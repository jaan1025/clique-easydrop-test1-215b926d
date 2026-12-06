import {
  parseAbiItem,
  type Address,
  type Hash,
  type PublicClient,
} from "viem"
import { deriveHandlerHash } from "@airdrop/airdrop-base/distributor"
import abi from "../abi"

const claimEvent = parseAbiItem(
  "event AirdropClaimed(address indexed account, bytes32 indexed root, uint256 amount)",
)

/** Locate the first block containing this distributor's code, including factory deployments. */
export async function getDistributorDeploymentBlock(
  client: PublicClient,
  distributor: Address,
  head: bigint,
  signal?: AbortSignal,
) {
  const hasCode = async (blockNumber: bigint) => {
    signal?.throwIfAborted()
    const code = await client.getCode({ address: distributor, blockNumber })
    return code !== undefined && code !== "0x"
  }
  if (!(await hasCode(head))) throw new Error("The distributor is not deployed on this network.")
  let low = 0n
  let high = head
  while (low < high) {
    const mid = (low + high) / 2n
    if (await hasCode(mid)) high = mid
    else low = mid + 1n
  }
  return low
}

export function getAllocationClaimLogs(
  client: PublicClient,
  p: { distributor: Address; root: Hash; account: Address; fromBlock: bigint; toBlock: bigint },
) {
  return client.getLogs({
    address: p.distributor,
    event: claimEvent,
    args: { root: p.root, account: p.account },
    fromBlock: p.fromBlock,
    toBlock: p.toBlock,
    strict: true,
  })
}
export function getAllocationClaimState(
  client: PublicClient,
  p: { distributor: Address; root: Hash; handler: string; dynamicRecipient?: boolean; blockNumber: bigint },
) {
  return client.readContract({
    address: p.distributor,
    abi,
    functionName: "claimed",
    args: [p.root, deriveHandlerHash(p.handler, p.dynamicRecipient)],
    blockNumber: p.blockNumber,
  })
}
