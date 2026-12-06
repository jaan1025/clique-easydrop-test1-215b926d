'use client';
import { useQuery } from '@tanstack/react-query';
import { usePublicClient } from 'wagmi';
import {
  evmPenaltyConfigQueryOptions,
  type UsePenaltyConfigParameters,
} from '../../../../../query/distributor/strategies/penalty';

export const usePenaltyConfig = (parameters: UsePenaltyConfigParameters) => {
  const { query, ...inputs } = parameters;
  const publicClient = usePublicClient({ chainId: inputs.chainId });
  return useQuery({
    ...evmPenaltyConfigQueryOptions({ ...inputs, publicClient }),
    ...query,
  });
};
