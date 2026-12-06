'use client';
import { useQuery } from '@tanstack/react-query';
import { useEvmPublicClient } from '@airdrop/chain-evm-kit/react';
import {
  evmConfigurationQueryOptions,
  type UseConfigurationParameters,
} from '../../../query/distributor';

export const useConfiguration = (
  parameters: UseConfigurationParameters,
) => {
  const { query, ...params } = parameters;
  const publicClient = useEvmPublicClient(params.chainId);

  return useQuery({
    ...evmConfigurationQueryOptions({ ...params, publicClient }),
    ...query,
  });
};
