'use client';
import { useQuery } from '@tanstack/react-query';
import type { Address, Hash } from 'viem';
import type { QueryParameter } from '@airdrop/acs-client/react';
import { useEvmPublicClient } from '@airdrop/chain-evm-kit/react';
import {
  evmHookStreamQueryOptions,
  type EvmHookStreamResult,
  type EvmHookStreamQueryKey,
} from '../../../../../query/distributor/strategies/lock';

export type UseHookStreamParameters = {
  chainId: number;
  distributor: Address | undefined;
  lockHook: Address | undefined;
  root: Hash | undefined;
  recipient: Address | undefined;
  handler: string | undefined;
  dynamicRecipient?: boolean;
  lastClaimedBlock: bigint | undefined;
} & QueryParameter<EvmHookStreamResult, Error, EvmHookStreamResult, EvmHookStreamQueryKey>;

export const useHookStream = (parameters: UseHookStreamParameters) => {
  const { chainId, distributor, lockHook, root, recipient, handler, dynamicRecipient, lastClaimedBlock, query } = parameters;
  const client = useEvmPublicClient(chainId);
  return useQuery({
    ...evmHookStreamQueryOptions(
      client,
      distributor && lockHook && root && recipient && handler && lastClaimedBlock !== undefined
        ? { chainId, distributor, lockHook, root, recipient, handler, dynamicRecipient, lastClaimedBlock }
        : undefined,
    ),
    ...query,
  });
};
