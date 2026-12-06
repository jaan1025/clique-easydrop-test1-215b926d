import {
  decodeAbiParameters,
  decodeFunctionData,
  encodeAbiParameters,
  encodePacked,
  keccak256,
  parseAbiItem,
  parseEventLogs,
  slice,
  size,
  type Address,
  type Hash,
  type Hex,
  type PublicClient,
  type TransactionReceipt,
} from "viem"
import {
  decodeSafeExecutionLog,
  decodeTransactionCall,
  type DecodedTransactionCall,
} from "@airdrop/chain-evm-kit/transaction"
import { deriveHandlerHash } from "@airdrop/airdrop-base/distributor"
import abi from "../abi"

const claimEvent = parseAbiItem(
  "event AirdropClaimed(address indexed account, bytes32 indexed root, uint256 amount)",
)
const configurationEvent = parseAbiItem(
  "event MerkleConfigurationUpdated(bytes32 indexed root, bytes32[] configurationIds)",
)
const hookDataAbi = [{ type: "bytes[]" }] as const
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
interface ClaimCall {
  handler: Hash
  recipient: Address
  root: Hash
  amount: bigint
  released: bigint
  extra: Hex
}

function assertSafeExecution(tree: DecodedTransactionCall, receipt: TransactionReceipt) {
  const expected = new Map<
    string,
    { address: Address; kind: "transaction" | "module"; count: number }
  >()
  const visit = (node: DecodedTransactionCall) => {
    if (node.status !== "decoded") return
    if (node.decoder === "safe" && node.functionName !== "multiSend") {
      if (node.call.operation !== "call")
        throw new Error("Safe execution through delegatecall cannot be attributed.")
      const kind = node.functionName === "execTransaction" ? "transaction" : "module"
      const key = `${node.call.to.toLowerCase()}:${kind}`
      expected.set(key, {
        address: node.call.to,
        kind,
        count: (expected.get(key)?.count ?? 0) + 1,
      })
    }
    node.children.forEach(visit)
  }
  visit(tree)
  const executions = receipt.logs.flatMap((log) => {
    const execution = decodeSafeExecutionLog(log)
    return execution ? [{ address: log.address, ...execution }] : []
  })
  for (const { address, kind, count } of expected.values()) {
    const outcomes = executions.filter((execution) => same(execution.address, address))
    if (
      outcomes.some((execution) => !execution.success) ||
      outcomes.filter((execution) => execution.kind === kind).length !== count
    )
      throw new Error("The Safe claim execution was unsuccessful or could not be verified.")
  }
}

/** Read v4 claim arguments; an envelope tree is not proof of successful execution. */
function decodeClaims(node: DecodedTransactionCall, distributor: Address): ClaimCall[] {
  if (node.status === "invalid" || node.status === "depth-limit")
    throw new Error("The claim transaction contains an unsupported or invalid call envelope.")
  if (node.status === "decoded")
    return node.children.flatMap((child) => decodeClaims(child, distributor))
  if (!same(node.call.to, distributor) || node.call.operation !== "call") return []
  const decoded = decodeFunctionData({ abi, data: node.call.data })
  if (decoded.functionName !== "claim") return []
  const [proof, , amount, released, handler, recipient, extra] = decoded.args
  // Recover the root from the already-hashed wire handler, not its display identity.
  let root = keccak256(encodePacked(["bytes32", "uint256"], [handler, amount]))
  for (const sibling of proof) {
    const pair =
      BigInt(root) < BigInt(sibling) ? ([root, sibling] as const) : ([sibling, root] as const)
    root = keccak256(encodePacked(["bytes32", "bytes32"], pair))
  }
  return [{ handler, recipient, root, amount, released, extra }]
}

export interface ClaimConfigurationParams {
  distributor: Address
  root: Hash
  handler: string
  dynamicRecipient?: boolean
  recipient: Address
  lastClaimedBlock: bigint
}

/**
 * Locate the last claim in the ledger's exact block. Supports direct calls and
 * encoded Safe/delegation envelopes, never traces or a chain-wide claim-log scan.
 * Historical reads require an RPC retaining the preceding block's state.
 */
export async function getClaimConfiguration(
  client: PublicClient,
  params: ClaimConfigurationParams,
) {
  const { distributor, root, lastClaimedBlock } = params
  const handlerHash = deriveHandlerHash(params.handler, params.dynamicRecipient)
  const logs = await client.getLogs({
    address: distributor,
    event: claimEvent,
    args: { root, account: params.recipient },
    fromBlock: lastClaimedBlock,
    toBlock: lastClaimedBlock,
    strict: true,
  })
  const transactions = [
    ...new Set(logs.sort((a, b) => b.logIndex - a.logIndex).map((log) => log.transactionHash)),
  ]
  for (const hash of transactions) {
    const [tx, receipt] = await Promise.all([
      client.getTransaction({ hash }),
      client.getTransactionReceipt({ hash }),
    ])
    if (receipt.status !== "success" || !tx.to) continue
    if (
      receipt.blockNumber !== lastClaimedBlock ||
      !logs.some((log) => log.transactionHash === hash && log.blockHash === receipt.blockHash)
    )
      throw new Error("The chain changed while resolving the claim. Please retry.")
    const tree = decodeTransactionCall({
      to: tx.to,
      data: tx.input,
      value: tx.value,
      operation: "call",
    })
    assertSafeExecution(tree, receipt)
    const calls = decodeClaims(tree, distributor)
    const events = parseEventLogs({ abi: [claimEvent], logs: receipt.logs, strict: true }).filter(
      (log) => same(log.address, distributor),
    )
    // Failed inner calls and runtime-generated nested claims can break this
    // correspondence. Never attribute an event by recipient alone.
    if (calls.length !== events.length)
      throw new Error("Could not uniquely match the encoded claims to their execution events.")
    for (let i = 0; i < calls.length; i++) {
      const call = calls[i]!
      const event = events[i]!
      const args = event.args as { account: Address; root: Hash; amount: bigint }
      if (
        !same(call.recipient, args.account) ||
        !same(call.root, args.root) ||
        args.amount > call.released
      )
        throw new Error("The claim arguments do not match their execution events.")
    }
    for (let i = calls.length - 1; i >= 0; i--) {
      const call = calls[i]!
      if (!same(call.handler, handlerHash) || !same(call.root, root)) continue
      const event = events[i]!
      if (size(call.extra) < 1) throw new Error("The claim configuration index is missing.")
      const configurationIndex = Number(BigInt(slice(call.extra, 0, 1)))
      const hookData = decodeAbiParameters(hookDataAbi, slice(call.extra, 1))
      if (!same(encodeAbiParameters(hookDataAbi, hookData), slice(call.extra, 1)))
        throw new Error("The claim has invalid hook data.")

      const updates = await client.getLogs({
        address: distributor,
        event: configurationEvent,
        args: { root },
        fromBlock: lastClaimedBlock,
        toBlock: lastClaimedBlock,
        strict: true,
      })
      // An update inside the claim tx could run in a hook AFTER configuration
      // selection but BEFORE AirdropClaimed. Log order alone cannot resolve it.
      if (updates.some((update) => update.transactionHash === hash))
        throw new Error("The batch configuration changed inside the claim transaction.")
      const update = updates
        .filter((log) => log.logIndex < event.logIndex)
        .sort((a, b) => b.logIndex - a.logIndex)[0]
      if (update && update.blockHash !== receipt.blockHash)
        throw new Error("The chain changed while resolving the configuration. Please retry.")
      const ids = update
        ? [
            ...new Set(
              (update.args.configurationIds as readonly Hash[]).map(
                (id) => id.toLowerCase() as Hash,
              ),
            ),
          ]
        : await client.readContract({
            address: distributor,
            abi,
            functionName: "getConfigurationIds",
            args: [root],
            blockNumber: lastClaimedBlock - 1n,
          })
      const configurationId = ids[configurationIndex]
      if (!configurationId) throw new Error("The claim's historical configuration is unavailable.")
      const block = await client.getBlock({ blockNumber: lastClaimedBlock })
      if (block.hash !== receipt.blockHash)
        throw new Error("The chain changed while resolving the configuration. Please retry.")
      return {
        configurationId,
        hookData: hookData[0],
        consumedDelta: (event.args as { amount: bigint }).amount,
        recipient: call.recipient,
        receipt,
        logIndex: event.logIndex,
        previousClaimLogIndex: events[i - 1]?.logIndex ?? -1,
      }
    }
  }
  throw new Error("The latest claim could not be identified in its recorded block.")
}
