import { deriveHandlerHash } from "@airdrop/airdrop-base/distributor"
import { queryOptions, skipToken } from "@tanstack/react-query"
import type { PublicClient } from "viem"
import { airdropEvmKeys } from "../../../keys"
import {
  getHookStream,
  type EvmHookStreamParams,
} from "../../../../contracts/distributor/strategies/lock/functions/hook-stream"

export const evmHookStreamQueryOptions = (
  client: PublicClient | undefined,
  params: (EvmHookStreamParams & { chainId: number }) | undefined,
) =>
  queryOptions({
    queryKey: airdropEvmKeys.hookStream(
      params && {
        chainId: params.chainId,
        distributor: params.distributor.toLowerCase(),
        lockHook: params.lockHook.toLowerCase(),
        root: params.root.toLowerCase(),
        recipient: params.recipient.toLowerCase(),
        handlerHash: deriveHandlerHash(params.handler, params.dynamicRecipient),
        lastClaimedBlock: params.lastClaimedBlock.toString(),
      },
    ),
    queryFn: client && params ? () => getHookStream(client, params) : skipToken,
    // These mappings are mutable, including after an allocation has claimed.
    staleTime: 0,
    retry: 1,
  })

export type { EvmHookStream, EvmHookStreamResult } from "../../../../contracts/distributor/strategies/lock/functions/hook-stream"
export type EvmHookStreamQueryKey = ReturnType<typeof airdropEvmKeys.hookStream>
