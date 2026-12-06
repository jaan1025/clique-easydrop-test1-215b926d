import { describe, expect, it, vi } from 'vitest';
import { type Address, parseAbiItem } from 'viem';
import { skipToken } from '@tanstack/react-query';
import { evmClaimedTransactionHashQueryOptions } from './claimed-transaction-hash';

// CHARACTERIZATION — pins the `getLogs` filter (event ABI, `account` arg,
// single-block `fromBlock == toBlock`) and the `logs[0]?.transactionHash ?? ''`
// shaping. Frozen boundary: the returned `string` hash is consumed by the arm
// react hooks → app-shared → apps. Must stay green UNCHANGED across the
// `getClaimedTransactionHash` extraction + delegation.

const DISTRIBUTOR = `0x${'d0'.repeat(20)}` as Address;
const RECIPIENT = `0x${'a1'.repeat(20)}` as Address;
const LAST_BLOCK = 4242n;

const baseParams = {
  appId: 'app',
  deployment: 'dep',
  batch: 'batch',
  chainId: 1,
  recipient: RECIPIENT,
  distributor: DISTRIBUTOR,
  lastClaimedBlock: LAST_BLOCK,
};

const callQueryFn = (getLogs: ReturnType<typeof vi.fn>): Promise<unknown> => {
  const { queryFn } = evmClaimedTransactionHashQueryOptions({
    ...baseParams,
    publicClient: { getLogs } as never,
  });
  if (queryFn === skipToken) throw new Error('expected a queryFn, got skipToken');
  return (queryFn as () => Promise<unknown>)();
};

describe('evmClaimedTransactionHashQueryOptions — queryFn [characterization]', () => {
  it('skipToken when any of publicClient / block / distributor / recipient is missing', () => {
    const withPc = {
      ...baseParams,
      publicClient: { getLogs: vi.fn() } as never,
    };
    expect(
      evmClaimedTransactionHashQueryOptions({ ...withPc, recipient: undefined })
        .queryFn,
    ).toBe(skipToken);
    expect(
      evmClaimedTransactionHashQueryOptions({ ...withPc, distributor: undefined })
        .queryFn,
    ).toBe(skipToken);
    expect(
      evmClaimedTransactionHashQueryOptions({
        ...withPc,
        lastClaimedBlock: undefined,
      }).queryFn,
    ).toBe(skipToken);
    expect(
      evmClaimedTransactionHashQueryOptions({
        ...baseParams,
        publicClient: undefined,
      }).queryFn,
    ).toBe(skipToken);
  });

  it('empty logs → empty string', async () => {
    const getLogs = vi.fn().mockResolvedValue([]);
    await expect(callQueryFn(getLogs)).resolves.toBe('');
  });

  it('single log → its transactionHash', async () => {
    const hash = `0x${'ab'.repeat(32)}`;
    const getLogs = vi.fn().mockResolvedValue([{ transactionHash: hash }]);
    await expect(callQueryFn(getLogs)).resolves.toBe(hash);
  });

  it('multiple logs → first log wins', async () => {
    const first = `0x${'11'.repeat(32)}`;
    const getLogs = vi
      .fn()
      .mockResolvedValue([
        { transactionHash: first },
        { transactionHash: `0x${'22'.repeat(32)}` },
      ]);
    await expect(callQueryFn(getLogs)).resolves.toBe(first);
  });

  it('passes the exact AirdropClaimed event, account arg, and single-block bounds', async () => {
    const getLogs = vi.fn().mockResolvedValue([]);
    await callQueryFn(getLogs);
    expect(getLogs).toHaveBeenCalledWith({
      address: DISTRIBUTOR,
      event: parseAbiItem(
        'event AirdropClaimed(address indexed account, bytes32 indexed root, uint256 amount)',
      ),
      args: { account: RECIPIENT },
      fromBlock: LAST_BLOCK,
      toBlock: LAST_BLOCK,
    });
  });
});
