'use client';
import { useQuery } from '@tanstack/react-query';
import type { Address, Hash } from 'viem';
import type { QueryParameter } from '@airdrop/acs-client/react';
import type { OutcomeTotals } from '@airdrop/airdrop-base/distributor';
import type { airdropEvmKeys } from '../../../query/keys';
import { useEvmPublicClient } from '@airdrop/chain-evm-kit/react';
import type { HookContracts } from '../../../contracts/distributor/strategies/claim-extra';
import { evmClaimOutcomeQueryOptions } from '../../../query/distributor/claim-outcome';

export type UseClaimOutcomeParameters = {
  chainId: number;
  distributor: Address | undefined;
  merkleRoot: Hash | undefined;
  handler: string | undefined;
  dynamicRecipient?: boolean;
  recipient: Address | undefined;
  lastClaimedBlock: bigint | undefined;
  consumed: bigint | undefined;
  hookContracts: HookContracts;
} & QueryParameter<OutcomeTotals | null, Error, OutcomeTotals | null, ReturnType<typeof airdropEvmKeys.claimOutcome>>;

export const useClaimOutcome = (parameters: UseClaimOutcomeParameters) => {
  const { query, ...params } = parameters;
  const client = useEvmPublicClient(params.chainId);
  const { distributor, merkleRoot: root, handler, recipient, lastClaimedBlock, consumed } = params;
  return useQuery({
    ...evmClaimOutcomeQueryOptions(client,
      distributor && root && handler && recipient && lastClaimedBlock !== undefined && consumed !== undefined && consumed > 0n
        ? { chainId: params.chainId, distributor, root, handler, dynamicRecipient: params.dynamicRecipient, recipient, lastClaimedBlock, consumed, hookContracts: params.hookContracts }
        : undefined,
    ),
    ...query,
  });
};
