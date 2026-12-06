import { queryOptions, skipToken } from '@tanstack/react-query';
import { type Address, type Hash, type PublicClient } from 'viem';
import { type QueryParameter } from '@airdrop/acs-client/react';
import { getPenaltyConfig } from '../../../../contracts/distributor/strategies/penalty/functions';
import { airdropEvmKeys } from '../../../keys';

type PenaltyConfigInputs = {
  linearPenaltyHook: Address | undefined;
  configurationId: Hash | undefined;
};

export type EvmPenaltyConfigData = Awaited<ReturnType<typeof getPenaltyConfig>>;
export type EvmPenaltyConfigQueryKey = ReturnType<
  typeof airdropEvmKeys.penaltyConfig
>;

/**
 * Read `LinearPenaltyHook.penaltyConfigs(configurationId)` — the penalty
 * window in raw unix seconds. `{0n, 0n}` is the contract's "never configured"
 * value (the mapping default), not a real window; the EVM contract carries no
 * stored rates — the penalty decays 100%→0% linearly across the window.
 */
export const evmPenaltyConfigQueryOptions = (
  params: PenaltyConfigInputs & {
    chainId: number;
    publicClient: PublicClient | undefined;
  },
) => {
  const { chainId, linearPenaltyHook, configurationId, publicClient } = params;
  return queryOptions({
    queryKey: airdropEvmKeys.penaltyConfig({
      chainId,
      linearPenaltyHook,
      configurationId,
    }),
    queryFn:
      publicClient && linearPenaltyHook && configurationId
        ? () =>
            getPenaltyConfig(publicClient, {
              linearPenaltyHook,
              configurationId,
            })
        : skipToken,
  });
};

export type UsePenaltyConfigParameters = PenaltyConfigInputs & {
  chainId: number;
} & QueryParameter<
    EvmPenaltyConfigData,
    Error,
    EvmPenaltyConfigData,
    EvmPenaltyConfigQueryKey
  >;
