'use client';

import { useMemo } from 'react';
import { withAbort } from '@airdrop/shared/utils';
import { type PublicClient } from 'viem';
import { signMessage as signClientMessage } from 'viem/actions';
import { type Config, useAccount, useConfig } from 'wagmi';
import { getAccount, getConnectorClient, getPublicClient } from 'wagmi/actions';
import { signMessage } from '../wallets';
import { useEnsureChainSwitched } from './wallet/use-ensure-chain-switched';

// Avoid viem's deeply instantiated generic client type at this boundary.
const resolvePublicClient = getPublicClient as unknown as (
  config: Config,
  parameters: { chainId: number },
) => PublicClient | undefined;

export interface MessageSigner {
  account: `0x${string}`;
  network: string;
  sign(message: string, options: { signal: AbortSignal }): Promise<string>;
}

export const useMessageSigner = ({
  chainId,
}: {
  chainId: number;
}): MessageSigner | undefined => {
  const config = useConfig();
  const { address, connector, isConnected } = useAccount();
  const { ensureChainSwitched } = useEnsureChainSwitched();

  return useMemo(() => {
    if (!isConnected || !address || !connector) return undefined;
    const account = address.toLowerCase() as `0x${string}`;

    return {
      account,
      network: `eip155:${chainId}`,
      async sign(message, { signal: callerSignal }) {
        const changed = new AbortController();
        const signal = AbortSignal.any([callerSignal, changed.signal]);
        let chainReady = false;
        const check = () => {
          const current = getAccount(config);
          if (
            !current.isConnected ||
            current.address?.toLowerCase() !== account ||
            current.connector?.uid !== connector.uid ||
            (chainReady && current.chainId !== chainId)
          ) {
            changed.abort(new Error('Wallet account or network changed'));
          }
          signal.throwIfAborted();
        };
        const unsubscribe = config.subscribe(
          state => state,
          () => {
            try {
              check();
            } catch {
              // The request observes the aborted signal at its next boundary.
            }
          },
        );
        try {
          check();
          await withAbort(() => ensureChainSwitched(chainId), signal);
          chainReady = true;
          check();
          const publicClient = resolvePublicClient(config, { chainId });
          if (!publicClient) throw new Error('Public client is required');
          const signed = await withAbort(
            () =>
              signMessage({
                account,
                message,
                publicClient,
                pollOptions: { signal },
                signMessage: async value => {
                  check();
                  const client = await getConnectorClient(config, {
                    account,
                    chainId,
                    connector,
                  });
                  check();
                  const signature = await signClientMessage(client, {
                    account,
                    message: value,
                  });
                  check();
                  return signature;
                },
              }),
            signal,
          );
          check();
          return signed.signature;
        } finally {
          unsubscribe();
          changed.abort();
        }
      },
    };
  }, [address, chainId, config, connector, ensureChainSwitched, isConnected]);
};
