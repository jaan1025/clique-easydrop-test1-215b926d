import type { Address } from 'viem';

export type Stream = {
  recipient: Address;
  revokeAuthority: Address;
  token: Address;
  amount: bigint;
  claimedAmount: bigint;
  startTime: bigint;
  cliffTime: bigint;
  endTime: bigint;
  startUnlockPercentage: bigint;
  cliffUnlockPercentage: bigint;
  pieceDuration: bigint;
};

/** Identity of an existing stream, independent of distributor configuration. */
export type EvmStreamRef = {
  lock: Address;
  streamId: bigint;
};

/**
 * Identifies the full stream state in struct order. Mutable fields such as
 * claimedAmount participate, so state changes produce a new identifier.
 */
export const getStreamIdentifier = (stream: Stream): string =>
  [
    stream.recipient,
    stream.revokeAuthority,
    stream.token,
    stream.amount,
    stream.claimedAmount,
    stream.startTime,
    stream.cliffTime,
    stream.endTime,
    stream.startUnlockPercentage,
    stream.cliffUnlockPercentage,
    stream.pieceDuration,
  ].join('-');
