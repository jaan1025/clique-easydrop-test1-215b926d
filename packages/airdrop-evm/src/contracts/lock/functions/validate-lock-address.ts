import {
  AbiDecodingDataSizeTooSmallError,
  BaseError,
  ContractFunctionRevertedError,
  ContractFunctionZeroDataError,
  isAddress,
  zeroAddress,
  type PublicClient,
} from 'viem';
import abi from '../abi';

/** Checks deployed code and CliqueLock read compatibility, not contract safety. */
export const validateLockAddress = async (
  publicClient: PublicClient,
  value: string,
): Promise<void> => {
  const address = value.trim();
  if (!isAddress(address, { strict: false }) || address === zeroAddress) {
    throw new Error('Enter a non-zero EVM lock contract address.');
  }
  const code = await publicClient.getCode({ address });
  if (!code || code === '0x') {
    throw new Error('No contract is deployed at this address on the selected chain.');
  }
  try {
    const nextStreamId = await publicClient.readContract({
      address,
      abi,
      functionName: 'nextStreamId',
    });
    await publicClient.readContract({
      address,
      abi,
      functionName: 'streams',
      args: [nextStreamId],
    });
  } catch (error) {
    const incompatible = error instanceof BaseError && error.walk((cause) =>
      cause instanceof ContractFunctionRevertedError ||
      cause instanceof ContractFunctionZeroDataError ||
      cause instanceof AbiDecodingDataSizeTooSmallError,
    );
    if (incompatible) {
      throw new Error('This contract does not support the expected CliqueLock read interface.', { cause: error });
    }
    // Preserve transport/provider failures so callers can report a failed check
    // without incorrectly labelling the contract as incompatible.
    throw error;
  }
};
