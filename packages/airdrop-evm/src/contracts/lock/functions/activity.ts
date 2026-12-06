import {
  numberToHex,
  parseAbiItem,
  parseEventLogs,
  toEventSelector,
  type Address,
  type PublicClient,
} from "viem"
import abi from "../abi"

const claimEvent = parseAbiItem(
  "event StreamClaimed(address indexed claimer, uint256 indexed streamId, uint256 amount)",
)
const creationEvent = parseAbiItem(
  "event StreamCreated(address indexed creator, address indexed beneficiary, uint256 indexed amount, uint256 streamId)",
)
const revocationEvent = parseAbiItem(
  "event StreamRevoked(address indexed caller, uint256 indexed streamId)",
)
export async function getLockDeploymentBlock(
  client: PublicClient,
  lock: Address,
  head: bigint,
  signal?: AbortSignal,
) {
  const hasCode = async (blockNumber: bigint) => {
    signal?.throwIfAborted()
    const code = await client.getCode({ address: lock, blockNumber })
    return code !== undefined && code !== "0x"
  }
  if (!(await hasCode(head))) throw new Error("The lock contract is not deployed on this network.")
  let low = 0n
  let high = head
  while (low < high) {
    const mid = (low + high) / 2n
    if (await hasCode(mid)) high = mid
    else low = mid + 1n
  }
  return low
}

export function getStreamActivityState(
  client: PublicClient,
  p: { lock: Address; streamId: bigint; blockNumber: bigint },
) {
  return client.readContract({
    address: p.lock,
    abi,
    functionName: "streams",
    args: [p.streamId],
    blockNumber: p.blockNumber,
  })
}

/** Read one complete block's receipts independently of the provider's log index. */
export async function getStreamActivityBlock(
  client: PublicClient,
  p: { lock: Address; streamId: bigint; blockNumber: bigint },
  signal?: AbortSignal,
) {
  const [block, receipts] = await Promise.all([
    client.getBlock({ blockNumber: p.blockNumber }),
    client.getBlockReceipts({ blockNumber: p.blockNumber }),
  ])
  signal?.throwIfAborted()
  const receiptTransactions = new Set(receipts.map((receipt) => receipt.transactionHash))
  if (
    receipts.length !== block.transactions.length ||
    receiptTransactions.size !== block.transactions.length ||
    block.transactions.some((hash) => !receiptTransactions.has(hash))
  )
    throw new Error(
      "The RPC returned incomplete block receipts. Please retry with a full-history RPC.",
    )
  if (receipts.some((receipt) => receipt.blockHash !== block.hash))
    throw new Error("The chain changed while reading stream receipts. Please retry.")
  const logs = parseEventLogs({
    abi: [creationEvent, claimEvent, revocationEvent] as const,
    eventName: ["StreamCreated", "StreamClaimed", "StreamRevoked"],
    args: { streamId: p.streamId },
    logs: receipts
      .filter((receipt) => receipt.status === "success")
      .flatMap((receipt) => receipt.logs),
    strict: true,
  })
    .filter((log) => log.address.toLowerCase() === p.lock.toLowerCase())
    .map((log) => ({
      transactionHash: log.transactionHash,
      logIndex: log.logIndex,
      eventName: log.eventName,
      // The abitype Register override widens args; strict decoding above
      // guarantees amount is a bigint for StreamClaimed.
      claimedAmount:
        log.eventName === "StreamClaimed" ? (log.args as { amount: bigint }).amount : 0n,
    }))
  return { hash: block.hash, logs }
}

/** One caller-supplied range; creation and updates require two topic layouts. */
export function getStreamActivityLogs(
  client: PublicClient,
  p: {
    lock: Address
    streamId: bigint
    fromBlock: bigint
    toBlock: bigint
    creationBlock?: bigint
  },
) {
  return Promise.all([
    // Both events index streamId at topics[2]. getLogs({ events }) cannot
    // retain indexed args, so use an explicit OR filter on topics[0].
    client
      .request({
        method: "eth_getLogs",
        params: [
          {
            address: p.lock,
            topics: [
              [toEventSelector(claimEvent), toEventSelector(revocationEvent)],
              null,
              numberToHex(p.streamId, { size: 32 }),
            ],
            fromBlock: numberToHex(p.fromBlock),
            toBlock: numberToHex(p.toBlock),
          },
        ],
      })
      .then((logs) =>
        parseEventLogs({
          abi: [claimEvent, revocationEvent] as const,
          eventName: ["StreamClaimed", "StreamRevoked"],
          args: { streamId: p.streamId },
          logs,
          strict: true,
        }),
      ),
    // Origin resolution already knows the creation block. Never fetch unrelated
    // creations again while scanning this stream's later claims.
    p.creationBlock !== undefined && (p.creationBlock < p.fromBlock || p.creationBlock > p.toBlock)
      ? Promise.resolve([])
      : client.getLogs({
          address: p.lock,
          event: creationEvent,
          fromBlock: p.creationBlock ?? p.fromBlock,
          toBlock: p.creationBlock ?? p.toBlock,
          strict: true,
        }),
  ]).then(([updates, creations]) => [
    ...updates,
    ...creations.filter((log) => log.args.streamId === p.streamId),
  ])
}
