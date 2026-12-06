import { isHex, slice, toEventSelector, type Hash, type Hex } from 'viem';

const transactionSuccess = toEventSelector('ExecutionSuccess(bytes32,uint256)');
const transactionFailure = toEventSelector('ExecutionFailure(bytes32,uint256)');
const moduleSuccess = toEventSelector('ExecutionFromModuleSuccess(address)');
const moduleFailure = toEventSelector('ExecutionFromModuleFailure(address)');

export const safeTransactionExecutionTopics = [transactionSuccess, transactionFailure] as const;

type SafeExecutionLog =
  | { kind: 'transaction'; success: boolean; safeTxHash: Hash }
  | { kind: 'module'; success: boolean };

/** Decode the event layout; callers check which Safe emitted it. */
export const decodeSafeExecutionLog = ({
  topics,
  data,
  removed,
}: {
  topics: readonly Hex[];
  data: Hex;
  removed?: boolean;
}): SafeExecutionLog | undefined => {
  if (removed) return undefined;

  const [selector, indexedValue] = topics;
  const indexedWord = topics.length === 2 && indexedValue?.length === 66 && isHex(indexedValue)
    ? indexedValue
    : undefined;
  if (selector === moduleSuccess || selector === moduleFailure) {
    if (!indexedWord || data !== '0x') return undefined;
    return { kind: 'module', success: selector === moduleSuccess };
  }

  if (selector !== transactionSuccess && selector !== transactionFailure) return undefined;
  if (!isHex(data)) return undefined;

  // Safe 1.1–1.3 logs encode (hash, payment) in data. Safe 1.4+ indexes the
  // hash and encodes only payment in data, with the same event selector.
  const success = selector === transactionSuccess;
  if (topics.length === 1 && data.length === 130) {
    return { kind: 'transaction', success, safeTxHash: slice(data, 0, 32) };
  }
  if (indexedWord && data.length === 66) {
    return { kind: 'transaction', success, safeTxHash: indexedWord };
  }
  return undefined;
};
