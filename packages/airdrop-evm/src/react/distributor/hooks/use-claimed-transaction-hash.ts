'use client';
import { useQuery } from '@tanstack/react-query';
import { useEvmPublicClient } from '@airdrop/chain-evm-kit/react';
import {
  evmClaimedTransactionHashQueryOptions,
  type UseClaimedTransactionHashParameters,
} from '../../../query/distributor';
import { useConsumption } from './use-consumption';

export const useClaimedTransactionHash = (
  parameters: UseClaimedTransactionHashParameters,
) => {
  const { query, ...params } = parameters;
  const publicClient = useEvmPublicClient(params.chainId);

  const consumptionQuery = useConsumption({
    appId: params.appId,
    deployment: params.deployment,
    batch: params.batch,
    chainId: params.chainId,
    merkleRoot: params.merkleRoot,
    handler: params.handler,
    dynamicRecipient: params.dynamicRecipient,
    distributor: params.distributor,
  });

  return useQuery({
    ...evmClaimedTransactionHashQueryOptions({
      ...params,
      lastClaimedBlock: consumptionQuery.data?.lastClaimedBlock,
      publicClient,
    }),
    ...query,
  });
};
