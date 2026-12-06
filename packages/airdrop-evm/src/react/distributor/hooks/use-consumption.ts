'use client';
import { useQuery } from '@tanstack/react-query';
import { useEvmPublicClient } from '@airdrop/chain-evm-kit/react';
import {
  evmConsumptionQueryOptions,
  type UseConsumptionParameters,
} from '../../../query/distributor';

export const useConsumption = (parameters: UseConsumptionParameters) => {
  const { query, ...params } = parameters;
  const publicClient = useEvmPublicClient(params.chainId);

  return useQuery({
    ...evmConsumptionQueryOptions({ ...params, publicClient }),
    ...query,
  });
};
