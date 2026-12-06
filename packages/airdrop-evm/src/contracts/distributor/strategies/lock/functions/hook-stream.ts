import {
  parseAbiItem,
  parseEventLogs,
  zeroAddress,
  type Address,
  type Hash,
  type PublicClient,
} from "viem"
import { getConfigurationIds } from "../../../functions/reads"
import { getClaimConfiguration } from "../../../functions/claim-configuration"
import { getStream } from "../../../../lock/functions/reads"
import { getStreamId, getStreamPreset } from "./index"

export interface EvmHookStreamParams {
  distributor: Address
  lockHook: Address
  root: Hash
  recipient: Address
  handler: string
  dynamicRecipient?: boolean
  lastClaimedBlock: bigint
}

export interface EvmHookStream extends EvmHookStreamParams {
  lock: Address
  streamId: bigint
  configurationId: Hash
}

export type EvmHookStreamResult =
  | { status: "resolved"; stream: EvmHookStream }
  | { status: "not-created"; stream?: undefined }
  | { status: "unavailable"; stream?: undefined }

/**
 * Resolve a currently enabled LockHook route using the configuration actually
 * selected at claim time. Empty current configuration means no product route;
 * historical decoding must never restore a revoked batch's claim access.
 */
export async function getHookStream(
  client: PublicClient,
  params: EvmHookStreamParams,
): Promise<EvmHookStreamResult> {
  const configurationIds = await getConfigurationIds(client, params)
  if (configurationIds.length === 0) return { status: "unavailable" }
  const claim = await getClaimConfiguration(client, params)
  const { configurationId } = claim
  if (!configurationIds.some((id) => id.toLowerCase() === configurationId.toLowerCase()))
    return { status: "unavailable" }
  if (claim.recipient.toLowerCase() !== params.recipient.toLowerCase())
    throw new Error("The allocation recipient no longer matches its last claim.")
  const creationEvent = parseAbiItem(
    "event StreamCreated(address indexed creator, address indexed beneficiary, uint256 indexed amount, uint256 streamId)",
  )
  const recipientCreations = parseEventLogs({
    abi: [creationEvent],
    logs: claim.receipt.logs,
    strict: true,
  }).filter((log) => {
    const args = log.args as { creator: Address; beneficiary: Address }
    return (
      log.logIndex > claim.previousClaimLogIndex &&
      log.logIndex < claim.logIndex &&
      args.beneficiary.toLowerCase() === params.recipient.toLowerCase()
    )
  })
  // The selected claim may be transfer-only even when another configuration
  // offered by this batch uses LockHook. Its receipt proves no stream was created.
  if (recipientCreations.length === 0) return { status: "not-created" }
  const creations = recipientCreations.filter(
    (log) => (log.args as { creator: Address }).creator.toLowerCase() === params.lockHook.toLowerCase(),
  )
  if (creations.length === 0) return { status: "unavailable" }
  const [preset, streamId] = await Promise.all([
    getStreamPreset(client, { ...params, configurationId }),
    getStreamId(client, params),
  ])
  if (preset.lock === zeroAddress) return { status: "unavailable" }
  const creation = creations[0]
  if (
    creations.length !== 1 ||
    !creation ||
    creation.address.toLowerCase() !== preset.lock.toLowerCase() ||
    (creation.args as { streamId: bigint }).streamId !== streamId
  )
    throw new Error(
      "The current lock hook route cannot be matched uniquely to this claim's stream.",
    )
  const stream = await getStream(client, { lock: preset.lock, streamId })
  if (stream.amount > 0n && stream.recipient.toLowerCase() !== params.recipient.toLowerCase())
    throw new Error("The lock hook mapping does not match this stream's recipient.")
  return { status: "resolved", stream: { ...params, lock: preset.lock, streamId, configurationId } }
}
