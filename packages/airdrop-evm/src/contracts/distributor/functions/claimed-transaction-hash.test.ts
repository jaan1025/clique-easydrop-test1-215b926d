import { describe, expect, it, vi } from 'vitest';
import { type Address, parseAbiItem } from 'viem';
import { getClaimedTransactionHash } from './claimed-transaction-hash';

const DISTRIBUTOR = `0x${'d0'.repeat(20)}` as Address;
const RECIPIENT = `0x${'a1'.repeat(20)}` as Address;
const BLOCK = 4242n;

const call = (getLogs: ReturnType<typeof vi.fn>) =>
  getClaimedTransactionHash({ getLogs } as never, {
    distributor: DISTRIBUTOR,
    recipient: RECIPIENT,
    blockNumber: BLOCK,
  });

describe('getClaimedTransactionHash', () => {
  it('empty logs → empty string', async () => {
    await expect(call(vi.fn().mockResolvedValue([]))).resolves.toBe('');
  });

  it('single log → its transactionHash', async () => {
    const hash = `0x${'ab'.repeat(32)}`;
    await expect(
      call(vi.fn().mockResolvedValue([{ transactionHash: hash }])),
    ).resolves.toBe(hash);
  });

  it('multiple logs → first log wins', async () => {
    const first = `0x${'11'.repeat(32)}`;
    await expect(
      call(
        vi.fn().mockResolvedValue([
          { transactionHash: first },
          { transactionHash: `0x${'22'.repeat(32)}` },
        ]),
      ),
    ).resolves.toBe(first);
  });

  it('filters by the AirdropClaimed event, account arg, single-block bounds', async () => {
    const getLogs = vi.fn().mockResolvedValue([]);
    await call(getLogs);
    expect(getLogs).toHaveBeenCalledWith({
      address: DISTRIBUTOR,
      event: parseAbiItem(
        'event AirdropClaimed(address indexed account, bytes32 indexed root, uint256 amount)',
      ),
      args: { account: RECIPIENT },
      fromBlock: BLOCK,
      toBlock: BLOCK,
    });
  });
});
