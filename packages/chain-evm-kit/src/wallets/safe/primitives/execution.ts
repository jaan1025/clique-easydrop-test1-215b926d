// Safe execution wait. Resolve the real on-chain execution of a tx submitted
// through a Safe multisig by polling `eth_getLogs` for its `ExecutionSuccess` /
// `ExecutionFailure` events. (Solana's Squads arm does the equivalent by polling
// the proposal account — see `wallets/squadsx/primitives/execution.ts`.)
import { hexToBigInt, numberToHex, type PublicClient } from 'viem';
import { clientRetry, type ClientRetryOptions } from '@airdrop/shared/utils';
import {
  decodeSafeExecutionLog,
  safeTransactionExecutionTopics,
} from '../../../transaction/safe-execution-log';
import { type SafeExecutionResult } from '../../types';

type RawLog = {
  topics: (`0x${string}`)[];
  data: `0x${string}`;
  transactionHash: `0x${string}` | null;
  removed?: boolean;
};

/**
 * Polls the Safe contract's `ExecutionSuccess` / `ExecutionFailure` logs via
 * plain `eth_getLogs` and resolves once a matching execution outcome is seen.
 *
 * What `write()` returned as `submittedHash` depends on the execution path,
 * so a log matches on EITHER identity:
 *   - Relayed execution (the Safe relay sponsors gas): `write()` returns the
 *     Safe's internal safeTxHash — no on-chain tx exists yet; the relayer
 *     submits one later. That execution tx's event ENCODES the safeTxHash, so
 *     Use that encoded hash to find its on-chain transaction.
 *   - Self-execution (an owner submits and pays gas — e.g. a 1/n Safe executed
 *     by its owner): `write()` returns the on-chain execution tx hash itself,
 *     which never appears inside the event — `log.transactionHash` catches it.
 * Matching only the event's encoded hash (the old behavior) left
 * self-executed Safes unresolvable: the wait timed out into a false failure
 * while the claim had executed on-chain (observed live on Sepolia).
 *
 * The shared decoder handles both indexed and unindexed Safe execution logs.
 * If self-execution reverts before Safe emits an event, the reverted receipt
 * for the submitted on-chain hash also proves failure.
 *
 * Key-free and RPC-agnostic: no Safe Transaction Service API call, and no
 * eth_newFilter / eth_getFilterChanges. (The previous `watchEvent` version
 * broke on RPCs that create filters but reject `eth_getFilterChanges` — e.g.
 * the WalletConnect Blockchain API free tier — rejecting the wait after the
 * Safe had already executed on-chain; `eth_getLogs` is universally supported.)
 * A transient RPC error keeps polling instead of failing the wait — strictly
 * more robust than the previous fail-fast `onError`.
 *
 * Each poll issues ONE bounded `eth_getLogs` over `[cursor, min(cursor +
 * MAX_SCAN_RANGE − 1, latest)]`, with the cursor riding a lag margin behind
 * the tip (see `INDEXER_LAG_MARGIN`). In steady state that is ~one poll
 * interval of blocks; a backlog wider than `MAX_SCAN_RANGE` (stale pre-send
 * `fromBlock`, or a tip that outran the cursor while the tab was throttled or
 * the machine suspended on a fast chain) is paged through window by window on
 * consecutive rounds — never clamped past, which would permanently skip the
 * unscanned middle and strand an execution event mined there. A fixed
 * `fromBlock..latest` range would instead grow for the entire wait and trip
 * provider `eth_getLogs` block-range caps (~10k blocks is a common cap;
 * Arbitrum-speed chains mint that in minutes), turning a healthy pending Safe
 * into a rejected request loop and a false timeout.
 *
 * @returns `{ onChainHash, success }` — the real on-chain hash and outcome.
 */
export const waitForExecution = async (params: {
  publicClient: PublicClient;
  safeAddress: `0x${string}`;
  /** The hash `write()` returned — on-chain tx hash (self-execution) or safeTxHash (relay). */
  submittedHash: `0x${string}`;
  fromBlock: bigint;
  /** Poll cadence/limits — visibility-aware `clientRetry` defaults (5s active / 30s background / 5h max). */
  pollOptions?: ClientRetryOptions;
}): Promise<SafeExecutionResult> => {
  const { publicClient, safeAddress, submittedHash, fromBlock, pollOptions } =
    params;

  // Confirmation margin kept between the cursor and the chain tip. A block can
  // be visible to `eth_blockNumber` before a lagging RPC indexer (e.g. the
  // WalletConnect Blockchain API free tier) returns its logs — advancing the
  // cursor straight to the tip skipped exactly such a block and stranded the
  // execution event (observed on Sepolia). Only blocks this deep are trusted as
  // fully indexed and marked scanned; the rolling tail above the cursor is
  // re-scanned every round until it ages past the margin.
  const INDEXER_LAG_MARGIN = 128n;
  // Per-round window size, kept under common provider `eth_getLogs`
  // block-range caps (the WC free tier rejects > 10k blocks). A wider backlog
  // is paged from the cursor FORWARD across rounds; it must never be clamped
  // to the recent `latest − MAX_SCAN_RANGE` tail, because the cursor advance
  // below would then mark the skipped middle as scanned and orphan an
  // execution event mined there.
  const MAX_SCAN_RANGE = 9000n;

  // Highest block already trusted as scanned. Never re-scanned below this.
  let cursor = fromBlock;

  // viem's `getLogs` ACTION cannot express a raw topic filter (it only builds
  // topics from ABI `event`/`events`, whose decode step would reintroduce the
  // indexed-ness ambiguity above) — so issue the `eth_getLogs` request
  // directly: one call, server-side filtered to both execution topic0s over
  // the inclusive `[from, to]` window.
  const fetchExecutionLogs = (from: bigint, to: bigint): Promise<RawLog[]> =>
    publicClient.request({
      method: 'eth_getLogs',
      params: [
        {
          address: safeAddress,
          topics: [safeTransactionExecutionTopics],
          fromBlock: numberToHex(from),
          toBlock: numberToHex(to),
        },
      ],
    });

  // One poll round; throws while no matching mined log exists — `clientRetry`'s
  // keep-polling signal (a throw from either RPC request itself lands in the
  // same bucket: transient failure = try again next round, cursor untouched).
  const findExecution = async (): Promise<SafeExecutionResult> => {
    const latest = hexToBigInt(
      await publicClient.request({ method: 'eth_blockNumber' }),
    );
    // Nothing to scan yet (a lagging RPC node answering behind our cursor) —
    // wait for the chain.
    if (latest < cursor) {
      throw new Error('No new blocks since the last scan');
    }
    // One bounded request per round, paging the backlog from the cursor
    // forward. Oldest-first: a deep backlog catches up over a few consecutive
    // rounds instead of skipping blocks.
    const to =
      latest - cursor + 1n > MAX_SCAN_RANGE
        ? cursor + MAX_SCAN_RANGE - 1n
        : latest;

    const logs = await fetchExecutionLogs(cursor, to);
    for (const log of logs) {
      const execution = decodeSafeExecutionLog(log);
      if (execution?.kind !== 'transaction' || !log.transactionHash) continue;

      // Dual-path match — `submittedHash` is whichever hash `write()` returned:
      //   self-execution → the on-chain execution tx hash → `log.transactionHash`
      //   relay          → the internal safeTxHash → the event's encoded hash
      const matchesOnChainTx = log.transactionHash === submittedHash;
      const matchesSafeTxHash = execution.safeTxHash === submittedHash;
      if (!matchesOnChainTx && !matchesSafeTxHash) continue;

      return { onChainHash: log.transactionHash, success: execution.success };
    }

    // Safe can revert the whole transaction before emitting any event.
    // A successful outer receipt still needs a matching Safe outcome event.
    const receipt = await publicClient
      .getTransactionReceipt({ hash: submittedHash })
      .catch(() => undefined);
    if (receipt?.status === 'reverted') {
      return { onChainHash: receipt.transactionHash, success: false };
    }

    // No match this round. Advance over the scanned window, but never past
    // tip − margin: blocks that deep are trusted as fully indexed and done for
    // good, while the recent tail stays re-scannable — so a log a lagging
    // indexer returns late is never skipped, even when a backlog page ends
    // inside the margin.
    const tipConfirmed = latest - INDEXER_LAG_MARGIN + 1n;
    const pageConfirmed = to + 1n;
    const confirmed =
      pageConfirmed < tipConfirmed ? pageConfirmed : tipConfirmed;
    if (confirmed > cursor) {
      cursor = confirmed;
    }
    throw new Error('Safe execution event not found on-chain yet');
  };

  try {
    return await clientRetry(findExecution, pollOptions);
  } catch (error) {
    // clientRetry rejects only on abort or timeout; re-shape the bare timeout
    // into an actionable Safe message (same idiom as the EIP-1271 message-approval
    // poll in `signing/eip1271-message-approval.ts`).
    if (
      error instanceof Error &&
      error.message === 'Client retry timeout exceeded'
    ) {
      throw new Error(
        'Safe execution was not detected on-chain within the timeout — the Safe transaction may still be pending',
        { cause: error },
      );
    }
    throw error;
  }
};
