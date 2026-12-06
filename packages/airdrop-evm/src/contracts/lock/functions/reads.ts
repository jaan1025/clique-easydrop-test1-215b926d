import type { Address, PublicClient } from 'viem';
import abi from '../abi';
import type { EvmStreamRef, Stream } from './stream';

export const getStream = async (
  publicClient: PublicClient,
  params: EvmStreamRef,
): Promise<Stream> => {
  const { lock, streamId } = params;
  const result = await publicClient.readContract({
    address: lock,
    abi,
    functionName: 'streams',
    args: [streamId],
  });

  return {
    recipient: result[0],
    revokeAuthority: result[1],
    token: result[2],
    amount: result[3],
    claimedAmount: result[4],
    startTime: result[5],
    cliffTime: result[6],
    endTime: result[7],
    startUnlockPercentage: result[8],
    cliffUnlockPercentage: result[9],
    pieceDuration: result[10],
  };
};

export const getClaimableAmount = async (
  publicClient: PublicClient,
  params: {
    lock: Address;
    stream: Stream;
  },
): Promise<bigint> => {
  const { lock, stream } = params;
  return await publicClient.readContract({
    address: lock,
    abi,
    functionName: 'calculateClaimableAmount',
    args: [stream],
  });
};
