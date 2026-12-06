import { describe, expect, it } from 'vitest';

import {
  CSV_HEADER,
  PRIMARY_KEY,
  buildCsv,
  buildMerkleLeafTemplate,
  deriveBatchName,
} from './csv-build';
import { sha256Hex } from '@airdrop/shared/utils';
import type { CsvRowInput } from '../types/csv';

// GOLDEN-LOCK: these vectors were captured from the CURRENT acs-client/core
// `csv-build.ts` output BEFORE the restructure. The CSV body + its sha256 are a
// cross-app idempotency contract (drives `STR<hash>` batch name and must stay
// byte-identical with the backend). Never change a preimage.

const EVM_ROWS: CsvRowInput[] = [
  {
    recipientAddress: '0xAbC0000000000000000000000000000000000001',
    amount: '1.5',
    scheduleCode: 'b:a',
    category: 'team',
    stakeHolder: 'alice',
  },
  {
    recipientAddress: '0xDEF0000000000000000000000000000000000002',
    amount: '1000',
    scheduleCode: 'seed',
    category: '',
    stakeHolder: '',
  },
  {
    recipientAddress: '0x0000000000000000000000000000000000000003',
    amount: '0.000001',
    scheduleCode: 'c',
    category: 'with,comma',
    stakeHolder: 'has"quote',
  },
];

const SOL_ROWS: CsvRowInput[] = [
  {
    recipientAddress: 'So11111111111111111111111111111111111111112',
    amount: '2.25',
    scheduleCode: 'b:a',
    category: 'team',
    stakeHolder: 'bob',
  },
  {
    recipientAddress: '4Nd1mBQtrMJVYVfKf2PJy9NZUZdTAsp7D4xWLs4gDB4T',
    amount: '500',
    scheduleCode: 'seed',
  },
];

const EVM_CSV =
  'address,allocation,scheduleCode,category,stakeHolder\n' +
  '0xabc0000000000000000000000000000000000001,1500000000000000000,b:a,team,alice\n' +
  '0xdef0000000000000000000000000000000000002,1000000000000000000000,seed,,\n' +
  '0x0000000000000000000000000000000000000003,1000000000000,c,"with,comma","has""quote"';

const SOL_CSV =
  'address,allocation,scheduleCode,category,stakeHolder\n' +
  'So11111111111111111111111111111111111111112,2250000000,b:a,team,bob\n' +
  '4Nd1mBQtrMJVYVfKf2PJy9NZUZdTAsp7D4xWLs4gDB4T,500000000000,seed,,';

const EVM_CSV_SHA =
  '0xa4a2db59705d2bf84d2a28699bf36fda9762461b5eaee53d7aa87e5315fd43ce';
const SOL_CSV_SHA =
  '0xe75ef875f707a697c6120ae2f4d2910bcd31ea16b428919f4aedb132e7c82e52';

describe('CSV_HEADER (golden)', () => {
  it('pins the canonical column order (category BEFORE stakeHolder)', () => {
    expect(CSV_HEADER).toBe(
      'address,allocation,scheduleCode,category,stakeHolder',
    );
  });
});

describe('buildCsv (golden)', () => {
  it('produces the byte-identical EVM body (lowercased addr, 18-decimal scale, RFC-4180 escapes)', () => {
    expect(buildCsv(EVM_ROWS, 18, false)).toBe(EVM_CSV);
  });

  it('produces the byte-identical Solana body (base58 preserved, 9-decimal scale)', () => {
    expect(buildCsv(SOL_ROWS, 9, true)).toBe(SOL_CSV);
  });

  it('has no trailing newline', () => {
    expect(buildCsv(EVM_ROWS, 18, false).endsWith('\n')).toBe(false);
  });

  it('pins the sha256 idempotency key for both arms', async () => {
    expect(await sha256Hex(buildCsv(EVM_ROWS, 18, false))).toBe(EVM_CSV_SHA);
    expect(await sha256Hex(buildCsv(SOL_ROWS, 9, true))).toBe(SOL_CSV_SHA);
  });

  it('serializes additional columns in sorted order without changing their values', () => {
    const rows: CsvRowInput[] = [
      {
        ...EVM_ROWS[0]!,
        extraFields: {
          referrer: '0xreferral',
          note: 'initial grant',
        },
      },
    ];

    expect(buildCsv(rows, 18, false)).toBe(
      'address,allocation,scheduleCode,category,stakeHolder,note,referrer\n' +
        '0xabc0000000000000000000000000000000000001,1500000000000000000,b:a,team,alice,initial grant,0xreferral',
    );
  });
});

describe('deriveBatchName (golden)', () => {
  it('takes the last 6 hex chars regardless of 0x prefix', () => {
    expect(deriveBatchName(EVM_CSV_SHA)).toBe('STRfd43ce');
    expect(deriveBatchName(EVM_CSV_SHA.slice(2))).toBe('STRfd43ce');
  });
});

// GOLDEN-LOCK: the merkle-leaf `template` string is part of the on-chain leaf
// PREIMAGE contract — the acs server feeds it to `clq::merkle::Tree::new` and the
// same CSV row + the same template must hash to the same 32-byte leaf forever.
// The full {chain} x {dynamicRecipient} matrix is pinned here.
//
//   - EVM,    static    → hex    address + uint256 allocation
//   - Solana, static    → base58 address + uint64  allocation
//   - dynamicRecipient  → raw    address (handler payload), allocation width
//                         STILL chain-driven (uint256 EVM / uint64 Solana)
//
// The `dynamicRecipient` arm was migrated here from airdrop-console's former
// `uploadTemplateFor`. Its static arms were already byte-identical to this
// builder's output (verified before the fold); only the `raw` address arm is new.
describe('buildMerkleLeafTemplate + PRIMARY_KEY (golden)', () => {
  it('pins the EVM static template (uint256 / hex addr)', () => {
    expect(buildMerkleLeafTemplate({ chainKind: 'evm' })).toBe(
      '{*address:hex}{allocation:uint256}',
    );
  });

  it('pins the Solana static template (uint64 / base58 addr)', () => {
    expect(buildMerkleLeafTemplate({ chainKind: 'solana' })).toBe(
      '{*address:base58}{allocation:uint64}',
    );
  });

  it('static arm is unaffected by an explicit dynamicRecipient: false', () => {
    expect(
      buildMerkleLeafTemplate({ chainKind: 'evm', dynamicRecipient: false }),
    ).toBe('{*address:hex}{allocation:uint256}');
    expect(
      buildMerkleLeafTemplate({ chainKind: 'solana', dynamicRecipient: false }),
    ).toBe('{*address:base58}{allocation:uint64}');
  });

  it('pins the EVM dynamic-recipient template (raw addr, uint256 alloc)', () => {
    expect(
      buildMerkleLeafTemplate({ chainKind: 'evm', dynamicRecipient: true }),
    ).toBe('{*address:raw}{allocation:uint256}');
  });

  it('pins the Solana dynamic-recipient template (raw addr, uint64 alloc)', () => {
    expect(
      buildMerkleLeafTemplate({ chainKind: 'solana', dynamicRecipient: true }),
    ).toBe('{*address:raw}{allocation:uint64}');
  });

  it('dynamicRecipient overrides ONLY the address encoding, never the allocation width', () => {
    const evmStatic = buildMerkleLeafTemplate({
      chainKind: 'evm',
      dynamicRecipient: false,
    });
    const evmDynamic = buildMerkleLeafTemplate({
      chainKind: 'evm',
      dynamicRecipient: true,
    });
    expect(evmStatic).toContain('{allocation:uint256}');
    expect(evmDynamic).toContain('{allocation:uint256}');
    expect(evmStatic).toContain('{*address:hex}');
    expect(evmDynamic).toContain('{*address:raw}');

    const solStatic = buildMerkleLeafTemplate({
      chainKind: 'solana',
      dynamicRecipient: false,
    });
    const solDynamic = buildMerkleLeafTemplate({
      chainKind: 'solana',
      dynamicRecipient: true,
    });
    expect(solStatic).toContain('{allocation:uint64}');
    expect(solDynamic).toContain('{allocation:uint64}');
    expect(solStatic).toContain('{*address:base58}');
    expect(solDynamic).toContain('{*address:raw}');
  });

  it('pins PRIMARY_KEY', () => {
    expect(PRIMARY_KEY).toBe('address');
  });
});
