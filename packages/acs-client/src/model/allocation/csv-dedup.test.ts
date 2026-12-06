import { describe, expect, it } from 'vitest';

import { dedupeAndSumRows } from './csv-dedup';
import { buildCsv, CSV_HEADER } from './csv-build';
import type { CsvRowInput } from '../types/csv';

// GOLDEN: dedup + BigInt sum is the per-batch fix that keeps a recipient to a
// single merkle leaf, byte-equivalent to legacy `splitManualRowsByScheduleCode`.

describe('dedupeAndSumRows', () => {
  it('sums duplicate EVM addresses (case-insensitive) into one row', () => {
    const rows: CsvRowInput[] = [
      {
        recipientAddress: '0xAbC0000000000000000000000000000000000001',
        amount: '1.5',
        scheduleCode: 'seed',
        category: 'team',
        stakeHolder: 'alice',
      },
      {
        recipientAddress: '0xabc0000000000000000000000000000000000001',
        amount: '2.5',
        scheduleCode: 'seed',
      },
      {
        recipientAddress: '0xDEF0000000000000000000000000000000000002',
        amount: '1000',
        scheduleCode: 'seed',
      },
    ];
    const out = dedupeAndSumRows(rows, 18, false);
    expect(out).toHaveLength(2);
    // 1.5 + 2.5 = 4; first occurrence keeps category/stakeHolder.
    expect(out[0]).toMatchObject({ amount: '4', category: 'team', stakeHolder: 'alice' });
    expect(out[1]).toMatchObject({ amount: '1000' });
  });

  it('produces the summed atomic units through buildCsv (no precision loss)', () => {
    const rows: CsvRowInput[] = [
      { recipientAddress: '0xabc0000000000000000000000000000000000001', amount: '1.5', scheduleCode: 'seed' },
      { recipientAddress: '0xabc0000000000000000000000000000000000001', amount: '2.5', scheduleCode: 'seed' },
    ];
    const csv = buildCsv(dedupeAndSumRows(rows, 18, false), 18, false);
    expect(csv).toBe(
      `${CSV_HEADER}\n0xabc0000000000000000000000000000000000001,4000000000000000000,seed,,`,
    );
  });

  it('preserves Solana base58 case (case-sensitive dedup, 9-decimal sum)', () => {
    const rows: CsvRowInput[] = [
      { recipientAddress: 'So11111111111111111111111111111111111111112', amount: '1', scheduleCode: 'seed' },
      { recipientAddress: 'So11111111111111111111111111111111111111112', amount: '0.5', scheduleCode: 'seed' },
    ];
    const out = dedupeAndSumRows(rows, 9, true);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      recipientAddress: 'So11111111111111111111111111111111111111112',
      amount: '1.5',
    });
  });

  it('is a no-op (preserves order) when there are no duplicates', () => {
    const rows: CsvRowInput[] = [
      { recipientAddress: '0x0000000000000000000000000000000000000001', amount: '1', scheduleCode: 'seed' },
      { recipientAddress: '0x0000000000000000000000000000000000000002', amount: '2', scheduleCode: 'seed' },
    ];
    const out = dedupeAndSumRows(rows, 18, false);
    expect(out.map((r) => r.amount)).toEqual(['1', '2']);
  });

  it('keeps big-integer allocations exact when summing (beyond 2^53)', () => {
    const rows: CsvRowInput[] = [
      { recipientAddress: '0xabc0000000000000000000000000000000000001', amount: '9007199254740993', scheduleCode: 'seed' },
      { recipientAddress: '0xabc0000000000000000000000000000000000001', amount: '1', scheduleCode: 'seed' },
    ];
    // 9007199254740993 + 1 = 9007199254740994 (a JS number would round to ...992).
    const out = dedupeAndSumRows(rows, 0, false);
    expect(out[0]!.amount).toBe('9007199254740994');
  });
});
