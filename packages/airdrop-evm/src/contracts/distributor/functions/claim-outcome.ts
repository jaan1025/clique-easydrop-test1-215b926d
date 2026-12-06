import { decodeAbiParameters, parseAbiItem, type PublicClient } from "viem"
import { configurationClaimed, type OutcomeTotals } from "@airdrop/airdrop-base/distributor"
import { getClaimConfiguration, type ClaimConfigurationParams } from "./claim-configuration"
import { resolveConfigurationById } from "../strategies/configuration"
import type { HookContracts } from "../strategies/claim-extra"

export interface ClaimOutcomeParams extends ClaimConfigurationParams {
  consumed: bigint
  hookContracts: HookContracts
}

/** Attribute a single claim from its selected configuration and historical state. */
export async function getClaimOutcome(
  client: PublicClient,
  params: ClaimOutcomeParams,
): Promise<OutcomeTotals | null> {
  const claim = await getClaimConfiguration(client, params)
  // A cumulative ledger can include earlier claims with different configurations
  // and penalty instants. The latest transaction alone cannot attribute them.
  if (claim.consumedDelta !== params.consumed) return null

  const configuration = await resolveConfigurationById(client, {
    distributor: params.distributor,
    configurationId: claim.configurationId,
    hookContracts: params.hookContracts,
    blockNumber: params.lastClaimedBlock,
  })
  if (configuration.strategies.length !== claim.hookData.length)
    throw new Error("The historical configuration does not match the claim's hook data.")

  // eth_call reads the end of a block. A same-transaction or later update can
  // differ from what the claim executed; never silently use that later state.
  const strategyUpdates = await client.getLogs({
    address: params.distributor,
    event: parseAbiItem("event HookAdded(bytes32 indexed configurationId)"),
    args: { configurationId: claim.configurationId },
    fromBlock: params.lastClaimedBlock,
    toBlock: params.lastClaimedBlock,
    strict: true,
  })
  const hasPenalty = configuration.strategies.some((strategy) => strategy.kind === "linearPenaltyHook")
  const penaltyUpdates = hasPenalty && params.hookContracts.linearPenalty
    ? await client.getLogs({
        address: params.hookContracts.linearPenalty,
        event: parseAbiItem("event PenaltyConfigSet(bytes32 indexed configurationId, (uint256 beginTime, uint256 endTime) penaltyConfig)"),
        args: { configurationId: claim.configurationId },
        fromBlock: params.lastClaimedBlock,
        toBlock: params.lastClaimedBlock,
        strict: true,
      })
    : []
  if ([...strategyUpdates, ...penaltyUpdates].some(
    (log) => log.transactionIndex >= claim.receipt.transactionIndex,
  )) throw new Error("The claim configuration changed during or after the claim in the same block.")

  const penaltyTimes = configuration.strategies.flatMap((strategy, index) =>
    strategy.kind === "linearPenaltyHook"
      ? [decodeAbiParameters(
          [{ type: "uint256" }, { type: "uint256" }],
          claim.hookData[index]!,
        )[1]]
      : [],
  )
  if (penaltyTimes.some((time) => time !== penaltyTimes[0]))
    throw new Error("The claim's penalty strategies use different timestamps.")
  if (configuration.strategies.some((strategy) => strategy.kind === "customHook"))
    return null

  const block = await client.getBlock({ blockNumber: params.lastClaimedBlock })
  if (block.hash !== claim.receipt.blockHash)
    throw new Error("The chain changed while resolving the claim outcome. Please retry.")
  return configurationClaimed({
    configuration,
    records: [{ consumedDelta: claim.consumedDelta, claimAtUnix: penaltyTimes[0] ?? 0n }],
  }).total
}
