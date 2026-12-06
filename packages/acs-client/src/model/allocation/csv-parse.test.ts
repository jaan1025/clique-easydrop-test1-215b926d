import { describe, expect, it } from 'vitest';

import { parseCsv } from './csv-parse';
import { buildCsv } from './csv-build';

const codes = new Set(['seed', 'team', 'a', 'b', 'c']);

describe('parseCsv', () => {
  it('parses valid rows and normalizes the schedule code', () => {
    const text =
      'address,allocation,scheduleCode,category,stakeHolder\n' +
      '0xabc0000000000000000000000000000000000001,1.5,b:a,team,alice';
    const rows = parseCsv(text, { validScheduleCodes: codes });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      recipientAddress: '0xabc0000000000000000000000000000000000001',
      amount: '1.5',
      scheduleCode: 'a:b',
      category: 'team',
      stakeHolder: 'alice',
      valid: true,
    });
  });

  it('preserves additional columns by case-sensitive header name and verbatim value', () => {
    const text =
      'address,allocation,scheduleCode,category,stakeHolder,referrer,Note\n' +
      '0xabc0000000000000000000000000000000000001,1.5,seed,team,alice,0xreferral, initial grant ';

    const rows = parseCsv(text, { validScheduleCodes: codes });

    expect(rows[0]).toMatchObject({
      valid: true,
      extraFields: {
        referrer: '0xreferral',
        Note: ' initial grant ',
      },
    });
  });

  it('returns a single invalid row when required columns are missing', () => {
    const rows = parseCsv('foo,bar\n1,2', { validScheduleCodes: codes });
    expect(rows).toEqual([
      {
        recipientAddress: '',
        amount: '',
        scheduleCode: '',
        extraFields: {},
        sourceLine: 1,
        valid: false,
        error: 'Line 1: Missing required columns (address, allocation, scheduleCode).',
      },
    ]);
  });

  it('returns [] for empty text', () => {
    expect(parseCsv('', { validScheduleCodes: codes })).toEqual([]);
  });

  it('flags invalid address / amount / unknown code', () => {
    const text =
      'address,allocation,scheduleCode\n' +
      'not-an-address,1,seed\n' +
      '0xabc0000000000000000000000000000000000001,0,seed\n' +
      '0xabc0000000000000000000000000000000000001,5,nope';
    const rows = parseCsv(text, { validScheduleCodes: codes });
    expect(rows[0].error).toBe('Line 2: Invalid address format');
    expect(rows[1].error).toBe('Line 3: Amount must be a positive number');
    expect(rows[2].error).toBe('Line 4: Unknown schedule code: nope');
  });

  it('respects a custom address validator', () => {
    const text = 'address,allocation,scheduleCode\nANY,1,seed';
    const rows = parseCsv(text, {
      validScheduleCodes: codes,
      validateAddress: (a) => a === 'ANY',
    });
    expect(rows[0].valid).toBe(true);
  });

  it('parses every row beyond the former 10,000-row boundary', () => {
    const body = Array.from(
      { length: 10_001 },
      () => '0xabc0000000000000000000000000000000000001,1,seed',
    ).join('\n');
    const text = `address,allocation,scheduleCode\n${body}`;

    expect(parseCsv(text, { validScheduleCodes: codes })).toHaveLength(10_001);
  });
});

const address = '0xabc0000000000000000000000000000000000001';
const header = 'address,allocation,scheduleCode,category,stakeHolder';
const parse = (text: string) => parseCsv(text, { validScheduleCodes: codes });

describe('CSV quoting and source locations', () => {
  it('does not shift metadata on quoted commas or escaped quotes', () => {
    expect(parse(`${header}\n${address},1,seed,"Team, A","Alice ""A"""`)[0]).toMatchObject({
      category: 'Team, A', stakeHolder: 'Alice "A"', valid: true, sourceLine: 2,
    });
  });

  it.each(['\n', '\r\n', '\r'])('preserves embedded line endings %j and counts physical lines', (newline) => {
    const text = [header, '', `${address},1,seed,"${newline}Team${newline}A${newline}",Alice`, '', 'bad,1,seed,,'].join(newline);
    const rows = parse(text);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      valid: true, category: `${newline}Team${newline}A${newline}`, stakeHolder: 'Alice', sourceLine: 3,
    });
    expect(rows[1]).toMatchObject({ valid: false, sourceLine: 8, error: 'Line 8: Invalid address format' });
  });

  it('accepts BOM, quoted/reordered canonical headers and empty cells', () => {
    const rows = parse(`\uFEFF"ALLOCATION",stakeHolder,scheduleCode,address,category,Note\r\n"1","",seed,"${address}",,""\r\n`);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      recipientAddress: address, amount: '1', category: undefined, stakeHolder: undefined,
      extraFields: { Note: '' }, valid: true,
    });
  });

  it('keeps existing unquoted metadata trimming while preserving quoted whitespace', () => {
    const rows = parse(`${header}\n${address},1,seed, Team , Alice \n${address},1,seed," Team "," Alice "`);
    expect(rows[0]).toMatchObject({ category: 'Team', stakeHolder: 'Alice', valid: true });
    expect(rows[1]).toMatchObject({ category: ' Team ', stakeHolder: ' Alice ', valid: true });
  });

  it('keeps extra column names case-sensitive and their decoded values verbatim', () => {
    const rows = parse(`${header},Note,note\n${address},1,seed,,," value, with ""quotes"" ", other `);
    expect(rows[0]).toMatchObject({ valid: true, extraFields: { Note: ' value, with "quotes" ', note: ' other ' } });
  });

  it.each([
    ['"Team', 'Unclosed quoted field'],
    ['Te"am,Alice', 'Unexpected quote'],
    ['"Team"suffix,Alice', 'Unexpected character after closing quote'],
    ['"Team\nA,Alice', 'Unclosed quoted field'],
  ])('rejects malformed quote syntax %j', (tail, message) => {
    const rows = parse(`${header}\n${address},1,seed,${tail}`);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ valid: false, sourceLine: 2 });
    expect(rows[0]?.error).toContain(`Line 2: ${message}`);
  });

  it.each(['Team,Alice,unexpected', 'Team'])('rejects mismatched column counts %j', (tail) => {
    const rows = parse(`${header}\n${address},1,seed,${tail}\n${address},2,seed,,Bob`);
    expect(rows[0]?.valid).toBe(false);
    expect(rows[0]?.error).toContain('Line 2: Expected 5 columns');
    expect(rows[1]).toMatchObject({ valid: true, stakeHolder: 'Bob', amount: '2' });
  });

  it.each([
    [`${header},Address`, 'Duplicate column: Address'],
    [`${header},note,note`, 'Duplicate column: note'],
    [`${header},`, 'Empty column name'],
    ['"address,allocation,scheduleCode', 'Unclosed quoted field'],
  ])('rejects ambiguous or malformed header %j', (csvHeader, message) => {
    const rows = parse(csvHeader);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.valid).toBe(false);
    expect(rows[0]?.error).toContain(`Line 1: ${message}`);
  });

  it('round-trips serializer quoting, including punctuation in extra headers', () => {
    // Zero decimals makes human and atomic units identical for this syntax test.
    const input = [{
      recipientAddress: address, amount: '12', scheduleCode: 'seed',
      category: '\nTeam, "A"\n', stakeHolder: 'Alice\r\nBob',
      extraFields: { 'note,"detail"': ' raw\n"quoted", value ' },
    }];
    const csv = buildCsv(input, 0, false);
    const rows = parse(csv);
    expect(rows[0]).toMatchObject({ ...input[0], valid: true });
    expect(buildCsv(rows, 0, false)).toBe(csv);
  });

  it('does not interpret commas inside a quoted amount as separate cells', () => {
    const rows = parse(`${header}\n${address},"1,000",seed,Team,Alice`);
    expect(rows[0]).toMatchObject({ amount: '1,000', category: 'Team', stakeHolder: 'Alice', valid: false });
    expect(rows[0]?.error).toContain('Amount must be a positive number');
  });

  it('rejects the file on broken quoting instead of exposing partial allocations', () => {
    const rows = parse(`${header}\n${address},1,seed,Team,Alice\n${address},2,seed,"Team"suffix,Bob\n${address},3,seed,,Charlie`);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ valid: false, sourceLine: 3, recipientAddress: '' });
    expect(rows[0]?.error).toContain('Unexpected character after closing quote');
  });

  it('keeps amount strings exact without automatic number conversion', () => {
    const rows = parse(`${header}\n${address},9007199254740993.0000001,seed,,`);
    expect(rows[0]).toMatchObject({ amount: '9007199254740993.0000001', valid: true });
  });

  it('tracks source lines through whitespace-only records and Unicode values', () => {
    const rows = parse(`\uFEFF \r\n${header}\r\n\t\r\n${address},1,seed,"团队\r\nA",爱丽丝\r\nbad,1,seed,,`);
    expect(rows[0]).toMatchObject({ valid: true, sourceLine: 4, category: '团队\r\nA', stakeHolder: '爱丽丝' });
    expect(rows[1]).toMatchObject({ valid: false, sourceLine: 6, error: 'Line 6: Invalid address format' });
  });
});
