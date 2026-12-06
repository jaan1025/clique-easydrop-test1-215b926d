import { queryOptions, skipToken } from '@tanstack/react-query';
import { type Hash } from 'viem';
import { getAllocation } from '@airdrop/acs-client/actions';
import type { AcsClient } from '@airdrop/acs-client/transport';
import { type QueryParameter } from '@airdrop/acs-client/react';
import { computeMerkleRoot } from '@airdrop/airdrop-base/distributor';
import { toBigInt } from '@airdrop/shared/utils';
import { airdropEvmKeys } from '../keys';

export type EvmMerkleRootData = Hash | null;
export type EvmMerkleRootQueryKey = ReturnType<
  typeof airdropEvmKeys.merkleRoot
>;

export const evmMerkleRootQueryOptions = (
  acsClient: AcsClient,
  params: {
    appId: string;
    deployment: string;
    chainId: number;
    batch: string | undefined;
    /** Merkle-leaf / allocation key (`addressHandler`) — the root is looked up
     * by the leaf, NOT the resolved claim recipient. The handler-hash is derived
     * from this (`computeMerkleRoot` re-hashes internally), so it is NOT a
     * separate param. */
    handler: string | undefined;
    dynamicRecipient?: boolean;
    sig?: string;
  },
) => {
  const { batch, handler } = params;
  return queryOptions({
    queryKey: airdropEvmKeys.merkleRoot({
      appId: params.appId,
      deployment: params.deployment,
      batch,
      chainId: params.chainId,
      handler,
      dynamicRecipient: params.dynamicRecipient,
    }),
    queryFn:
      batch && handler
        ? async (): Promise<EvmMerkleRootData> => {
            const { allocation, addressHandler, extra } =
              (await getAllocation(acsClient, {
                appId: params.appId,
                batch,
                addressHandler: handler,
                deploymentId: params.deployment,
                sig: params.sig,
              })) ?? {};
            const proof = extra?.proof as Hash[] | undefined;
            if (!proof || !allocation || !addressHandler) {
              return null;
            }
            return computeMerkleRoot('evm', {
              proof,
              handler: addressHandler,
              dynamicRecipient: params.dynamicRecipient,
              amount: toBigInt(allocation),
            }) as Hash;
          }
        : skipToken,
    staleTime: Infinity,
    gcTime: Infinity,
  });
};

export type UseMerkleRootParameters = {
  appId: string;
  deployment: string;
  batch: string | undefined;
  chainId: number;
  /** Merkle-leaf / allocation key (`addressHandler`). */
  handler: string | undefined;
  dynamicRecipient?: boolean;
  sig?: string;
} & QueryParameter<
  EvmMerkleRootData,
  Error,
  EvmMerkleRootData,
  EvmMerkleRootQueryKey
>;
