import { useQuery, skipToken } from '@tanstack/react-query';
import { getAddressBindingsByAddress } from '@airdrop/acs-client/actions';
import { usePublicClient } from '@airdrop/acs-client/react';
import { isAcsError } from '@airdrop/acs-client/transport';
import type { WalletSet } from '@airdrop/acs-client/model';

export interface AllocationHandler {
  addressHandler: string;
  walletSet?: WalletSet;
}

export const useAllocationHandler = (params: {
  appId: string;
  address: string | undefined;
  dynamicRecipient: boolean | undefined;
}) => {
  const { appId, address, dynamicRecipient } = params;
  const client = usePublicClient();

  return useQuery({
    queryKey: ['claim', 'allocation-handler', appId, address, dynamicRecipient],
    queryFn:
      address && dynamicRecipient !== undefined
        ? async (): Promise<AllocationHandler> => {
            if (!dynamicRecipient) {
              return { addressHandler: address.toLowerCase() };
            }

            try {
              const { data } = await getAddressBindingsByAddress(client, {
                appId,
                address,
              });
              const { addressHandler, wallet } = data;
              const [binding, other] = wallet.filter(
                entry =>
                  entry.addressHandler.toLowerCase() === address.toLowerCase(),
              );
              if (!binding || other) {
                throw new Error('Expected one matching wallet binding.');
              }
              return { addressHandler, walletSet: binding.walletSet };
            } catch (error) {
              // Only an explicitly absent binding permits the direct-wallet path.
              if (
                isAcsError(error) &&
                error.status === 404 &&
                error.message === 'Address not found'
              ) {
                return { addressHandler: address };
              }
              throw error;
            }
          }
        : skipToken,
    staleTime: 60_000,
  });
};
