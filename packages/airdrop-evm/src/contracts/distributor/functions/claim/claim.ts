import {
  type PublicClient,
  type WalletClient,
  type Address,
  type Hash,
} from 'viem';
import { type EvmTxHandle } from '@airdrop/chain-evm-kit/wallets';
import { computeMerkleRootFromHash } from '@airdrop/airdrop-base/distributor';
import abi from '../../abi';
import { getRequiredFee } from '../reads';
import { sendTransaction } from '../../../../transaction/send';

export const claim = async (
  publicClient: PublicClient,
  walletClient: WalletClient,
  params: {
    distributor: Address;
    proof: Hash[];
    signature: Hash;
    amount: bigint;
    onBehalfOf: Address;
    released: bigint;
    handlerHash: Hash;
    extra?: Hash;
  },
): Promise<EvmTxHandle> => {
  const {
    distributor,
    proof,
    signature,
    amount,
    onBehalfOf,
    released,
    handlerHash,
    extra,
  } = params;

  const root = computeMerkleRootFromHash('evm', { proof, handlerHash, amount });
  const fee = await getRequiredFee(publicClient, { distributor, root, amount });

  const args = [
    proof,
    signature,
    amount,
    released,
    handlerHash,
    onBehalfOf,
    (extra ?? '0x') as Hash,
  ] as const;

  return sendTransaction({
    write: async () => {
      const { request } = await publicClient.simulateContract({
        address: distributor,
        abi,
        functionName: 'claim',
        args,
        value: fee,
        account: walletClient.account!,
      });
      return walletClient.writeContract(request);
    },
    account: walletClient.account!.address,
    publicClient,
  });
};
