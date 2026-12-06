import { describe, expect, it, vi } from 'vitest';
import { hexToBigInt, numberToHex, TransactionReceiptNotFoundError } from 'viem';
import { waitForExecution } from './execution';

// ---------------------------------------------------------------------------
// Topic0 hashes for Safe execution events (identical across v1.3.0 / v1.4.1):
//   ExecutionSuccess(bytes32,uint256) = 0x442e715f...
//   ExecutionFailure(bytes32,uint256) = 0x23428b18...
//
// The implementation polls raw `eth_getLogs` (via `publicClient.request`)
// rather than decoded events to avoid the indexed-ness ambiguity:
//   - v1.4.1 Safes: txHash is INDEXED → lives in log.topics[1]
//   - v1.3.0 Safes: txHash is NOT INDEXED → first 32 bytes of log.data
//
// A log matches on EITHER identity of `submittedHash` (what `write()`
// returned): the on-chain execution tx hash (self-execution) via
// `log.transactionHash`, or the internal safeTxHash (relayed execution) via
// the event's encoded hash.
//
// It scans a MOVING window per poll: eth_blockNumber → ONE eth_getLogs over
// the inclusive [cursor, min(cursor + MAX_SCAN_RANGE − 1, latest)] range — a
// backlog wider than MAX_SCAN_RANGE (stale fromBlock, or a tip that outran the
// cursor while the tab was throttled/suspended) is paged forward across
// rounds, never clamped past. After a cleanly scanned no-match round the
// cursor advances over the scanned window but never past
// latest − INDEXER_LAG_MARGIN + 1 — deep blocks are never re-scanned, but the
// recent 128-block tail is re-scanned every round so a log a lagging RPC
// indexer returns late is never skipped. The fake below models that honestly:
// each scripted round answers eth_blockNumber, and its chain snapshot is
// served through a range filter on the requested fromBlock/toBlock — a log is
// only findable while a window actually covers its blockNumber.
// ---------------------------------------------------------------------------

const SUCCESS_TOPIC0 =
  '0x442e715f626346e8c54381002da614f62bee8d27386535b2521ec8540898556e' as `0x${string}`;
const FAILURE_TOPIC0 =
  '0x23428b18acfb3ea64b08dc0c1d296ea9c09702c09083ca5272e64d115b687d23' as `0x${string}`;

type TestLog = {
  topics: (`0x${string}`)[];
  data: `0x${string}`;
  transactionHash: `0x${string}` | null;
  removed: boolean;
  /** Fake-only: which block the log lives in — drives the range filter. */
  blockNumber: bigint;
};

type EthGetLogsFilter = {
  address: `0x${string}`;
  topics: (`0x${string}` | `0x${string}`[])[];
  fromBlock: `0x${string}`;
  toBlock: `0x${string}`;
};

type RequestArgs = {
  method: string;
  params?: [EthGetLogsFilter];
};

/** One poll round of the fake chain. */
type Round = {
  /** eth_blockNumber answer for this round (or an Error to throw). */
  latest: bigint | Error;
  /** Chain log snapshot visible this round; served through the range filter. */
  chain?: TestLog[];
  /** Force eth_getLogs to throw this round (transient RPC failure). */
  logsError?: Error;
  /** Receipt status for the submitted hash, if it is an on-chain transaction. */
  receiptStatus?: 'success' | 'reverted';
};

/**
 * Fake publicClient. Each poll round starts with eth_blockNumber, which
 * advances the script (the last round repeats past the script's end). The
 * eth_getLogs handler honors the requested fromBlock/toBlock: it returns only
 * the round's chain logs whose blockNumber falls inside the inclusive range.
 */
const fakeClient = (rounds: Round[]) => {
  const seen: EthGetLogsFilter[] = [];
  let round = -1;
  let blockNumberCalls = 0;
  const client = {
    getTransactionReceipt: async ({ hash }: { hash: `0x${string}` }) => {
      const status = rounds[round]?.receiptStatus;
      if (!status) throw new TransactionReceiptNotFoundError({ hash });
      return { status, transactionHash: hash };
    },
    request: async ({ method, params }: RequestArgs) => {
      if (method === 'eth_blockNumber') {
        blockNumberCalls += 1;
        round = Math.min(round + 1, rounds.length - 1);
        const r = rounds[round]!;
        if (r.latest instanceof Error) throw r.latest;
        return numberToHex(r.latest);
      }
      expect(method).toBe('eth_getLogs');
      const filter = params![0];
      seen.push(filter);
      const r = rounds[round]!;
      if (r.logsError) throw r.logsError;
      const from = hexToBigInt(filter.fromBlock);
      const to = hexToBigInt(filter.toBlock);
      return (r.chain ?? []).filter(
        (log) => log.blockNumber >= from && log.blockNumber <= to,
      );
    },
  } as unknown as import('viem').PublicClient;
  return {
    client,
    seen,
    getLogsCalls: () => seen.length,
    blockNumberCalls: () => blockNumberCalls,
  };
};

/** [fromBlock, toBlock] pairs actually requested, for cursor-motion asserts. */
const seenRanges = (seen: EthGetLogsFilter[]) =>
  seen.map((filter) => [filter.fromBlock, filter.toBlock]);

const SAFE = '0xSafe0000' as `0x${string}`;
// A Safe-internal safeTxHash — what `write()` returns under RELAYED execution.
const SAFE_TX =
  '0xdeadbeef01000000000000000000000000000000000000000000000000000000' as `0x${string}`;
const ON_CHAIN = '0xrealHash01' as `0x${string}`;
// 32 bytes of zero for payment (non-indexed)
const ZERO_PAYMENT = '0000000000000000000000000000000000000000000000000000000000000000';

const fastPoll = { activeInterval: 1, backgroundInterval: 1 };

type LogExtras = { block?: bigint; removed?: boolean };

/** Build a v1.3.0-style raw log: txHash is NOT indexed — first 32 bytes of data. */
const v130Log = (
  topic0: `0x${string}`,
  safeTxHash: `0x${string}`,
  onChainHash: `0x${string}` | null,
  { block = 1n, removed = false }: LogExtras = {},
): TestLog => ({
  topics: [topic0],
  // data = abi.encode(txHash, payment) = 32 bytes txHash + 32 bytes payment
  data: `0x${safeTxHash.slice(2).padStart(64, '0')}${ZERO_PAYMENT}`,
  transactionHash: onChainHash,
  removed,
  blockNumber: block,
});

/** Build a v1.4.1-style raw log: txHash IS indexed — in topics[1]. data = only payment. */
const v141Log = (
  topic0: `0x${string}`,
  safeTxHash: `0x${string}`,
  onChainHash: `0x${string}` | null,
  { block = 1n, removed = false }: LogExtras = {},
): TestLog => ({
  topics: [topic0, safeTxHash],
  // data = abi.encode(payment) = 32 bytes
  data: `0x${ZERO_PAYMENT}`,
  transactionHash: onChainHash,
  removed,
  blockNumber: block,
});

describe('waitForExecution', () => {
  // ── v1.3.0 layout (txHash in data) ────────────────────────────────────────

  it('[v1.3.0] resolves with success:true on matching ExecutionSuccess log', async () => {
    const { client } = fakeClient([
      { latest: 100n, chain: [v130Log(SUCCESS_TOPIC0, SAFE_TX, ON_CHAIN)] },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SAFE_TX,
      fromBlock: 0n,
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: ON_CHAIN, success: true });
  });

  it('[v1.3.0] resolves with success:false on matching ExecutionFailure log', async () => {
    const { client } = fakeClient([
      { latest: 100n, chain: [v130Log(FAILURE_TOPIC0, SAFE_TX, ON_CHAIN)] },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SAFE_TX,
      fromBlock: 0n,
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: ON_CHAIN, success: false });
  });

  // ── v1.4.1 layout (txHash in topics[1]) ───────────────────────────────────

  it('[v1.4.1] resolves with success:true on matching ExecutionSuccess log', async () => {
    const { client } = fakeClient([
      { latest: 100n, chain: [v141Log(SUCCESS_TOPIC0, SAFE_TX, ON_CHAIN)] },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SAFE_TX,
      fromBlock: 0n,
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: ON_CHAIN, success: true });
  });

  it('[v1.4.1] resolves with success:false on matching ExecutionFailure log', async () => {
    const { client } = fakeClient([
      { latest: 100n, chain: [v141Log(FAILURE_TOPIC0, SAFE_TX, ON_CHAIN)] },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SAFE_TX,
      fromBlock: 0n,
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: ON_CHAIN, success: false });
  });

  // ── Execution-path duality: what `write()` returned decides the match ─────
  //
  // Self-execution (an owner submits and pays gas): `write()` returns the
  // ON-CHAIN execution tx hash — the event's encoded safeTxHash is a different
  // value, so only the `log.transactionHash` arm can match. Relay: `write()`
  // returns the internal safeTxHash — only the encoded-hash arm can match.
  // Every hash is distinct within each test so a regression to single-path
  // matching fails it.

  // The on-chain execution tx hash — what `write()` returns under SELF-execution.
  const SELF_EXEC_TX =
    '0x5e1fe4ec00000000000000000000000000000000000000000000000000000001' as `0x${string}`;
  // The safeTxHash the execution event encodes — deliberately ≠ SELF_EXEC_TX.
  const EVENT_SAFE_TX =
    '0xabcdef0200000000000000000000000000000000000000000000000000000000' as `0x${string}`;

  it('[self-execution] resolves via log.transactionHash when the event encodes a DIFFERENT safeTxHash (v1.4.1)', async () => {
    const { client } = fakeClient([
      {
        latest: 100n,
        chain: [v141Log(SUCCESS_TOPIC0, EVENT_SAFE_TX, SELF_EXEC_TX)],
      },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SELF_EXEC_TX,
      fromBlock: 0n,
      pollOptions: fastPoll,
    });
    // This exact case was the production bug: safeTxHash-only matching never
    // resolved a self-executed Safe and timed out into a false failure.
    expect(result).toEqual({ onChainHash: SELF_EXEC_TX, success: true });
  });

  it('[self-execution] resolves via log.transactionHash when the event encodes a DIFFERENT safeTxHash (v1.3.0)', async () => {
    const { client } = fakeClient([
      {
        latest: 100n,
        chain: [v130Log(SUCCESS_TOPIC0, EVENT_SAFE_TX, SELF_EXEC_TX)],
      },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SELF_EXEC_TX,
      fromBlock: 0n,
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: SELF_EXEC_TX, success: true });
  });

  it('[self-execution] reports success:false on a matching ExecutionFailure log', async () => {
    const { client } = fakeClient([
      {
        latest: 100n,
        chain: [v141Log(FAILURE_TOPIC0, EVENT_SAFE_TX, SELF_EXEC_TX)],
      },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SELF_EXEC_TX,
      fromBlock: 0n,
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: SELF_EXEC_TX, success: false });
  });

  it('[self-execution] reports a reverted receipt even when Safe emitted no event', async () => {
    const { client, getLogsCalls } = fakeClient([{ latest: 100n, receiptStatus: 'reverted' }]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SELF_EXEC_TX,
      fromBlock: 0n,
      pollOptions: { ...fastPoll, maxDuration: 50 },
    });
    expect(result).toEqual({ onChainHash: SELF_EXEC_TX, success: false });
    expect(getLogsCalls()).toBe(1);
  });

  it('waits for the Safe outcome when only a successful outer receipt is indexed', async () => {
    const { client, getLogsCalls } = fakeClient([
      { latest: 100n, receiptStatus: 'success' },
      { latest: 101n, chain: [v141Log(FAILURE_TOPIC0, EVENT_SAFE_TX, SELF_EXEC_TX)] },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SELF_EXEC_TX,
      fromBlock: 0n,
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: SELF_EXEC_TX, success: false });
    expect(getLogsCalls()).toBe(2);
  });

  it('skips an indexed execution log with a missing payment word', async () => {
    const { client, getLogsCalls } = fakeClient([
      { latest: 100n, chain: [{ ...v141Log(SUCCESS_TOPIC0, EVENT_SAFE_TX, SELF_EXEC_TX), data: '0x' }] },
      { latest: 101n, chain: [v141Log(FAILURE_TOPIC0, EVENT_SAFE_TX, SELF_EXEC_TX)] },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SELF_EXEC_TX,
      fromBlock: 0n,
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: SELF_EXEC_TX, success: false });
    expect(getLogsCalls()).toBe(2);
  });

  it('[relay] resolves via the encoded safeTxHash when log.transactionHash is a DIFFERENT hash', async () => {
    const { client } = fakeClient([
      { latest: 100n, chain: [v141Log(SUCCESS_TOPIC0, SAFE_TX, ON_CHAIN)] },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SAFE_TX,
      fromBlock: 0n,
      pollOptions: fastPoll,
    });
    // Resolves with the REAL on-chain hash, never echoing the safeTxHash back.
    expect(result).toEqual({ onChainHash: ON_CHAIN, success: true });
  });

  // ── Wire shape ─────────────────────────────────────────────────────────────

  it('issues eth_getLogs filtered to the Safe address and both execution topic0s over [fromBlock, latest]', async () => {
    const { client, seen } = fakeClient([
      {
        latest: 200n,
        chain: [v141Log(SUCCESS_TOPIC0, SAFE_TX, ON_CHAIN, { block: 150n })],
      },
    ]);
    await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SAFE_TX,
      fromBlock: 123n,
      pollOptions: fastPoll,
    });
    expect(seen).toHaveLength(1);
    expect(seen[0]).toEqual({
      address: SAFE,
      topics: [[SUCCESS_TOPIC0, FAILURE_TOPIC0]],
      fromBlock: '0x7b',
      toBlock: '0xc8',
    });
  });

  // ── Polling behavior: lag-margin cursor ────────────────────────────────────

  it('keeps polling on empty rounds and resolves once the log appears', async () => {
    const { client, getLogsCalls } = fakeClient([
      { latest: 10n },
      { latest: 20n },
      {
        latest: 30n,
        chain: [v141Log(SUCCESS_TOPIC0, SAFE_TX, ON_CHAIN, { block: 25n })],
      },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SAFE_TX,
      fromBlock: 0n,
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: ON_CHAIN, success: true });
    expect(getLogsCalls()).toBe(3);
  });

  it('advances the cursor to tip − margin after a clean round: deep blocks are never re-scanned, the recent tail is', async () => {
    const { client, seen } = fakeClient([
      { latest: 10_000n },
      {
        latest: 10_050n,
        chain: [v141Log(SUCCESS_TOPIC0, SAFE_TX, ON_CHAIN, { block: 10_040n })],
      },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SAFE_TX,
      fromBlock: 9_500n,
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: ON_CHAIN, success: true });
    // Round 1 scans [9500, 10000] cleanly → cursor = 10000 − 128 + 1 = 9873.
    // Round 2 starts there: blocks below 9873 are done for good, while the
    // 128-block tail [9873, 10000] is covered a second time.
    expect(seenRanges(seen)).toEqual([
      [numberToHex(9_500n), numberToHex(10_000n)],
      [numberToHex(9_873n), numberToHex(10_050n)],
    ]);
  });

  it('re-scans the lag tail: a log the RPC indexer returns late (block already below eth_blockNumber) is still found', async () => {
    // The execution landed at block 9950 — visible to eth_blockNumber in round
    // 1, but the lagging indexer only returns the log in round 2.
    const lateLog = v141Log(SUCCESS_TOPIC0, SAFE_TX, ON_CHAIN, {
      block: 9_950n,
    });
    const { client, seen } = fakeClient([
      { latest: 10_000n }, // log exists on-chain but eth_getLogs omits it
      { latest: 10_010n, chain: [lateLog] },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SAFE_TX,
      fromBlock: 9_500n,
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: ON_CHAIN, success: true });
    // Had the cursor advanced to latest + 1 (= 10001) after round 1, block
    // 9950 would never be scanned again and the event would be stranded — the
    // margin keeps [9873, 10000] re-scannable.
    expect(seenRanges(seen)).toEqual([
      [numberToHex(9_500n), numberToHex(10_000n)],
      [numberToHex(9_873n), numberToHex(10_010n)],
    ]);
  });

  it('pages a deep backlog in MAX_SCAN_RANGE windows — every request stays under common eth_getLogs caps, no block is skipped', async () => {
    const { client, seen } = fakeClient([
      {
        latest: 20_000n,
        chain: [v141Log(SUCCESS_TOPIC0, SAFE_TX, ON_CHAIN, { block: 19_000n })],
      },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SAFE_TX,
      fromBlock: 0n, // stale pre-send fromBlock, 20k blocks behind
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: ON_CHAIN, success: true });
    // Three ≤9000-block pages walk the whole span [0, 20000] forward; the log
    // at 19000 is met by the third. No request exceeds the range cap, and no
    // block between fromBlock and the tip goes unscanned.
    expect(seenRanges(seen)).toEqual([
      [numberToHex(0n), numberToHex(8_999n)],
      [numberToHex(9_000n), numberToHex(17_999n)],
      [numberToHex(18_000n), numberToHex(20_000n)],
    ]);
  });

  it('a tip that outran the cursor between polls is paged through, not clamped past — the mid-gap log is still found', async () => {
    // Regression: the pre-fix clamp (`from = max(cursor, latest − 9000 + 1)`)
    // would scan [21001, 30000] in round 2 and advance the cursor to 29873,
    // permanently orphaning the execution at 15000 → 5h false timeout for a tx
    // that DID execute (throttled/suspended tab on a fast chain).
    const { client, seen } = fakeClient([
      { latest: 10_000n },
      {
        // The machine slept: the tip jumped 20k blocks and the execution
        // landed at 15000 in the meantime.
        latest: 30_000n,
        chain: [v141Log(SUCCESS_TOPIC0, SAFE_TX, ON_CHAIN, { block: 15_000n })],
      },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SAFE_TX,
      fromBlock: 9_500n,
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: ON_CHAIN, success: true });
    // Round 1 clean → cursor 9873. Round 2 pages [9873, 18872] and meets the
    // log at 15000 inside the would-have-been-skipped gap.
    expect(seenRanges(seen)).toEqual([
      [numberToHex(9_500n), numberToHex(10_000n)],
      [numberToHex(9_873n), numberToHex(18_872n)],
    ]);
  });

  it('finds a log mined after the initial window (block > first-round latest)', async () => {
    const { client, seen } = fakeClient([
      { latest: 10n },
      {
        latest: 20n,
        chain: [v141Log(SUCCESS_TOPIC0, SAFE_TX, ON_CHAIN, { block: 15n })],
      },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SAFE_TX,
      fromBlock: 0n,
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: ON_CHAIN, success: true });
    // At this chain height the whole span sits inside the lag margin, so the
    // cursor never leaves 0 — round 2 widens to [0, 20] and covers block 15.
    expect(seenRanges(seen)).toEqual([
      ['0x0', '0xa'],
      ['0x0', '0x14'],
    ]);
  });

  it('does not advance the cursor on a transient eth_getLogs error — the failed window is re-scanned and the log found', async () => {
    // Log at 9900: below the NEXT tip−margin (10050 − 127 = 9923), so a cursor
    // bump on the failed round would orphan it forever.
    const logAt9900 = v141Log(SUCCESS_TOPIC0, SAFE_TX, ON_CHAIN, {
      block: 9_900n,
    });
    const { client, seen } = fakeClient([
      { latest: 10_000n },
      // The log is already mined in this round's window, but the request dies.
      { latest: 10_050n, chain: [logAt9900], logsError: new Error('rpc down') },
      { latest: 10_050n, chain: [logAt9900] },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SAFE_TX,
      fromBlock: 9_500n,
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: ON_CHAIN, success: true });
    // Round 1 clean → cursor 9873. Round 2 failed → cursor must stay 9873 →
    // round 3 re-scans the exact same window and finds the log.
    expect(seenRanges(seen)).toEqual([
      [numberToHex(9_500n), numberToHex(10_000n)],
      [numberToHex(9_873n), numberToHex(10_050n)],
      [numberToHex(9_873n), numberToHex(10_050n)],
    ]);
  });

  it('treats a transient eth_blockNumber error as keep-polling, not a failure', async () => {
    const { client, seen, blockNumberCalls } = fakeClient([
      { latest: new Error('rpc down') },
      {
        latest: 10n,
        chain: [v141Log(SUCCESS_TOPIC0, SAFE_TX, ON_CHAIN, { block: 5n })],
      },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SAFE_TX,
      fromBlock: 0n,
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: ON_CHAIN, success: true });
    expect(blockNumberCalls()).toBe(2);
    // The failed round issued no eth_getLogs; the first window starts at origin.
    expect(seenRanges(seen)).toEqual([['0x0', '0xa']]);
  });

  it('keeps polling without issuing eth_getLogs when the node answers behind the cursor (latest < from)', async () => {
    const { client, seen, blockNumberCalls } = fakeClient([
      { latest: 10_000n },
      // A lagging node answers below the advanced cursor (9873) — pure wait.
      { latest: 9_800n },
      {
        latest: 10_010n,
        chain: [v141Log(SUCCESS_TOPIC0, SAFE_TX, ON_CHAIN, { block: 9_950n })],
      },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SAFE_TX,
      fromBlock: 9_500n,
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: ON_CHAIN, success: true });
    expect(blockNumberCalls()).toBe(3);
    // Round 2 was a pure wait — only rounds 1 and 3 hit eth_getLogs.
    expect(seenRanges(seen)).toEqual([
      [numberToHex(9_500n), numberToHex(10_000n)],
      [numberToHex(9_873n), numberToHex(10_010n)],
    ]);
  });

  // ── Log filtering ──────────────────────────────────────────────────────────

  it('skips removed (reorg) and wrong-hash logs, resolving only on a later real match', async () => {
    const { client, getLogsCalls } = fakeClient([
      {
        latest: 10n,
        chain: [
          // removed — should be skipped
          v141Log(SUCCESS_TOPIC0, SAFE_TX, ON_CHAIN, { block: 3n, removed: true }),
          // wrong on BOTH identities (encoded hash and transactionHash) — skipped
          v141Log(
            SUCCESS_TOPIC0,
            '0xwrongHash000000000000000000000000000000000000000000000000000000' as `0x${string}`,
            ON_CHAIN,
            { block: 4n },
          ),
        ],
      },
      {
        latest: 20n,
        chain: [v141Log(SUCCESS_TOPIC0, SAFE_TX, ON_CHAIN, { block: 15n })],
      },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SAFE_TX,
      fromBlock: 0n,
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: ON_CHAIN, success: true });
    // First round contained only skippable logs — a second poll was needed.
    expect(getLogsCalls()).toBe(2);
  });

  it('skips non-matching txHash and resolves on the correct one in the same round (v1.4.1)', async () => {
    const OTHER_TX =
      '0xother00000000000000000000000000000000000000000000000000000000000' as `0x${string}`;
    const { client } = fakeClient([
      {
        latest: 10n,
        chain: [
          v141Log(SUCCESS_TOPIC0, OTHER_TX, '0xwrongOnChain' as `0x${string}`, {
            block: 2n,
          }),
          v141Log(SUCCESS_TOPIC0, SAFE_TX, ON_CHAIN, { block: 3n }),
        ],
      },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SAFE_TX,
      fromBlock: 0n,
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: ON_CHAIN, success: true });
  });

  it('skips non-matching txHash and resolves on the correct one in the same round (v1.3.0)', async () => {
    const OTHER_TX =
      '0xother00000000000000000000000000000000000000000000000000000000000' as `0x${string}`;
    const { client } = fakeClient([
      {
        latest: 10n,
        chain: [
          v130Log(SUCCESS_TOPIC0, OTHER_TX, '0xwrongOnChain' as `0x${string}`, {
            block: 2n,
          }),
          v130Log(SUCCESS_TOPIC0, SAFE_TX, ON_CHAIN, { block: 3n }),
        ],
      },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SAFE_TX,
      fromBlock: 0n,
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: ON_CHAIN, success: true });
  });

  it('picks the outcome by submittedHash when the round holds both event kinds', async () => {
    const OTHER_TX =
      '0xother00000000000000000000000000000000000000000000000000000000000' as `0x${string}`;
    const { client } = fakeClient([
      {
        latest: 10n,
        chain: [
          v141Log(SUCCESS_TOPIC0, OTHER_TX, '0xotherOnChain' as `0x${string}`, {
            block: 2n,
          }),
          v141Log(FAILURE_TOPIC0, SAFE_TX, ON_CHAIN, { block: 3n }),
        ],
      },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SAFE_TX,
      fromBlock: 0n,
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: ON_CHAIN, success: false });
  });

  it('never resolves with a null transactionHash — the log stays in the re-scanned tail until complete', async () => {
    const { client, seen } = fakeClient([
      // Matching log exists but is incomplete (null txHash).
      {
        latest: 10n,
        chain: [v141Log(SUCCESS_TOPIC0, SAFE_TX, null, { block: 7n })],
      },
      // Next round: the same log, now complete, still at block 7.
      {
        latest: 12n,
        chain: [v141Log(SUCCESS_TOPIC0, SAFE_TX, ON_CHAIN, { block: 7n })],
      },
    ]);
    const result = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SAFE_TX,
      fromBlock: 0n,
      pollOptions: fastPoll,
    });
    expect(result).toEqual({ onChainHash: ON_CHAIN, success: true });
    // Block 7 sits inside the lag margin, so the cursor holds at 0 and round 2
    // re-covers it — the completed log is picked up, never orphaned.
    expect(seenRanges(seen)).toEqual([
      ['0x0', '0xa'],
      ['0x0', '0xc'],
    ]);
  });

  // ── Termination ────────────────────────────────────────────────────────────

  it('rejects with an actionable Safe message when maxDuration elapses, keeping the timeout as cause', async () => {
    const { client } = fakeClient([{ latest: 10n }]);
    const error = await waitForExecution({
      publicClient: client,
      safeAddress: SAFE,
      submittedHash: SAFE_TX,
      fromBlock: 0n,
      pollOptions: { ...fastPoll, maxDuration: 30 },
    }).then(
      () => null,
      (e: unknown) => e as Error,
    );

    expect(error?.message).toMatch(/Safe execution/);
    expect(error?.message).toMatch(/may still be pending/);
    expect((error?.cause as Error | undefined)?.message).toBe(
      'Client retry timeout exceeded',
    );
  });

  it('rejects without polling when the signal is already aborted', async () => {
    const request = vi.fn();
    const client = { request } as unknown as import('viem').PublicClient;
    const controller = new AbortController();
    controller.abort();

    await expect(
      waitForExecution({
        publicClient: client,
        safeAddress: SAFE,
        submittedHash: SAFE_TX,
        fromBlock: 0n,
        pollOptions: { ...fastPoll, signal: controller.signal },
      }),
    ).rejects.toThrow(/aborted/i);
    expect(request).not.toHaveBeenCalled();
  });
});
