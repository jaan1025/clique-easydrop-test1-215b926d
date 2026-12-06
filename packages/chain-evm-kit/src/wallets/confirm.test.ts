import { describe, expect, it, vi } from 'vitest';
import { confirmTransaction } from './confirm';

// ---------------------------------------------------------------------------
// Stubs
// ---------------------------------------------------------------------------

const EOA_HASH = '0xeoa0000000000000000000000000000000000000000000000000000000000001' as `0x${string}`;
const SAFE_TX_HASH = `0x${'aa'.repeat(32)}` as const;
const ON_CHAIN_HASH = '0xonchain000000000000000000000000000000000000000000000000000000001' as `0x${string}`;
const SAFE_ACCOUNT = '0xSafeAccount0000000000000000000000000000' as `0x${string}`;

const MOCK_RECEIPT = { status: 'success', transactionHash: EOA_HASH } as unknown as import('viem').TransactionReceipt;
const MOCK_SAFE_RECEIPT = { status: 'success', transactionHash: ON_CHAIN_HASH } as unknown as import('viem').TransactionReceipt;

// ---------------------------------------------------------------------------
// EOA handle dispatch
// ---------------------------------------------------------------------------

describe('confirmTransaction — EOA handle', () => {
  it('calls waitForTransactionReceipt with the eoa hash', async () => {
    const waitForTransactionReceipt = vi.fn().mockResolvedValue(MOCK_RECEIPT);
    const publicClient = {
      waitForTransactionReceipt,
    } as unknown as import('viem').PublicClient;

    const receipt = await confirmTransaction(
      { kind: 'eoa', hash: EOA_HASH },
      { publicClient },
    );

    expect(receipt).toBe(MOCK_RECEIPT);
    // The viem publicClient.waitForTransactionReceipt is called internally by
    // waitForTransactionReceipt (util); assert the on-chain hash passed through.
    expect(waitForTransactionReceipt).toHaveBeenCalledOnce();
    const callArg = waitForTransactionReceipt.mock.calls[0]?.[0] as { hash: string } | undefined;
    expect(callArg?.hash).toContain(EOA_HASH.slice(2));
  });
});

// ---------------------------------------------------------------------------
// Safe handle dispatch — success path
// ---------------------------------------------------------------------------

describe('confirmTransaction — Safe handle (success)', () => {
  it('polls Safe execution logs, then calls waitForTransactionReceipt with the on-chain hash', async () => {
    const waitForTransactionReceipt = vi.fn().mockResolvedValue(MOCK_SAFE_RECEIPT);

    // eth_getLogs stub: the first poll round serves a matching ExecutionSuccess
    // log. Raw-log shape as in safe/execution.ts / safe/execution.test.ts.
    const SUCCESS_TOPIC0 =
      '0x442e715f626346e8c54381002da614f62bee8d27386535b2521ec8540898556e' as `0x${string}`;
    const ZERO_PAYMENT = '0000000000000000000000000000000000000000000000000000000000000000';
    // v1.4.1 layout: txHash indexed in topics[1]
    const successLog = {
      topics: [SUCCESS_TOPIC0, SAFE_TX_HASH],
      data: `0x${ZERO_PAYMENT}` as `0x${string}`,
      transactionHash: ON_CHAIN_HASH,
      removed: false,
    };

    // The watcher polls eth_blockNumber (moving-cursor window bound) before
    // each eth_getLogs round — answer both.
    const request = vi.fn(async ({ method }: { method: string }) => {
      if (method === 'eth_blockNumber') return '0x64';
      expect(method).toBe('eth_getLogs');
      return [successLog];
    });

    const publicClient = {
      waitForTransactionReceipt,
      request,
    } as unknown as import('viem').PublicClient;

    // Relay-shaped handle: `submittedHash` carries the safeTxHash the event encodes.
    const receipt = await confirmTransaction(
      { kind: 'safe', submittedHash: SAFE_TX_HASH, account: SAFE_ACCOUNT, fromBlock: 0n },
      { publicClient },
    );

    expect(receipt).toBe(MOCK_SAFE_RECEIPT);
    const getLogsCalls = request.mock.calls.filter(
      ([arg]) => (arg as { method: string }).method === 'eth_getLogs',
    );
    expect(getLogsCalls).toHaveLength(1);
    expect(waitForTransactionReceipt).toHaveBeenCalledOnce();
    // Must have used the on-chain hash, not the safe tx hash.
    const callArg = waitForTransactionReceipt.mock.calls[0]?.[0] as { hash: string } | undefined;
    expect(callArg?.hash).toContain(ON_CHAIN_HASH.slice(2));
  });
});

// ---------------------------------------------------------------------------
// Safe handle dispatch — failure path (success:false)
// ---------------------------------------------------------------------------

describe('confirmTransaction — Safe handle (ExecutionFailure)', () => {
  it('throws an Error containing the on-chain hash when the Safe tx fails on-chain', async () => {
    const FAILURE_TOPIC0 =
      '0x23428b18acfb3ea64b08dc0c1d296ea9c09702c09083ca5272e64d115b687d23' as `0x${string}`;
    const ZERO_PAYMENT = '0000000000000000000000000000000000000000000000000000000000000000';
    // v1.4.1 layout
    const failureLog = {
      topics: [FAILURE_TOPIC0, SAFE_TX_HASH],
      data: `0x${ZERO_PAYMENT}` as `0x${string}`,
      transactionHash: ON_CHAIN_HASH,
      removed: false,
    };

    const request = vi.fn(async ({ method }: { method: string }) => {
      if (method === 'eth_blockNumber') return '0x64';
      expect(method).toBe('eth_getLogs');
      return [failureLog];
    });
    const waitForTransactionReceipt = vi.fn();

    const publicClient = {
      waitForTransactionReceipt,
      request,
    } as unknown as import('viem').PublicClient;

    await expect(
      confirmTransaction(
        { kind: 'safe', submittedHash: SAFE_TX_HASH, account: SAFE_ACCOUNT, fromBlock: 0n },
        { publicClient },
      ),
    ).rejects.toThrow(ON_CHAIN_HASH);

    // Must NOT have called waitForTransactionReceipt after failure.
    expect(waitForTransactionReceipt).not.toHaveBeenCalled();
  });
});
