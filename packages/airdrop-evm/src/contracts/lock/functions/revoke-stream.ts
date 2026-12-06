import type { PublicClient, WalletClient } from 'viem';
import type { EvmTxHandle } from '@airdrop/chain-evm-kit/wallets';
import abi from '../abi';
import { sendTransaction } from '../../../transaction/send';
import type { EvmStreamRef } from './stream';

export const revokeStream = (
  publicClient: PublicClient,
  walletClient: WalletClient,
  params: EvmStreamRef,
): Promise<EvmTxHandle> => {
  const { lock, streamId } = params;
  return sendTransaction({
    write: async () => {
      const { request } = await publicClient.simulateContract({
        address: lock,
        abi,
        functionName: 'revokeStream',
        args: [streamId],
        account: walletClient.account!,
      });
      return walletClient.writeContract(request);
    },
    account: walletClient.account!.address,
    publicClient,
  });
};
