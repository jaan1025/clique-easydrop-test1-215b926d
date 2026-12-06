import { queryOptions, skipToken } from "@tanstack/react-query"
import { deriveHandlerHash } from "@airdrop/airdrop-base/distributor"
import type { PublicClient } from "viem"
import { getClaimOutcome, type ClaimOutcomeParams } from "../../contracts/distributor/functions/claim-outcome"
import { airdropEvmKeys } from "../keys"

export const evmClaimOutcomeQueryOptions = (
  client: PublicClient | undefined,
  params: (ClaimOutcomeParams & { chainId: number }) | undefined,
) => queryOptions({
  queryKey: airdropEvmKeys.claimOutcome(params && {
    chainId: params.chainId,
    distributor: params.distributor.toLowerCase(),
    root: params.root.toLowerCase(),
    recipient: params.recipient.toLowerCase(),
    handlerHash: deriveHandlerHash(params.handler, params.dynamicRecipient),
    lastClaimedBlock: params.lastClaimedBlock.toString(),
    consumed: params.consumed.toString(),
    lockHook: params.hookContracts.lock?.toLowerCase(),
    linearPenaltyHook: params.hookContracts.linearPenalty?.toLowerCase(),
    transferWithCapHook: params.hookContracts.transferWithCap?.toLowerCase(),
    transferOrCoinFlipHook: params.hookContracts.transferOrCoinFlip?.toLowerCase(),
  }),
  queryFn: client && params ? () => getClaimOutcome(client, params) : skipToken,
  retry: 1,
})
