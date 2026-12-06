import type { ParsedRow, ParseCsvOptions } from '../types/csv';
import { isWalletAddress } from '../address';
import { parseCsvRecords } from './csv-records';
import { normalizeScheduleCode, splitScheduleCode } from './schedule-code';

/**
 * Parse human-unit allocation CSVs. Quoting matches buildCsv's wire serializer,
 * but amounts stay as decimal strings here; scaling happens after token
 * metadata is available.
 */
export function parseCsv(text: string, options: ParseCsvOptions): ParsedRow[] {
  const [headerRecord, ...records] = parseCsvRecords(text);
  if (!headerRecord) return [];
  const validateAddress = options.validateAddress ?? isWalletAddress;
  const invalidHeader = (error: string): ParsedRow[] => [{
    recipientAddress: '',
    amount: '',
    scheduleCode: '',
    extraFields: {},
    sourceLine: headerRecord.line,
    valid: false,
    error: `Line ${headerRecord.line}: ${error}`,
  }];
  if (headerRecord.error) return invalidHeader(headerRecord.error);

  // Canonical columns are case-insensitive; extra names retain their case.
  const rawHeader = headerRecord.cells.map((h) => h.trim());
  const header = rawHeader.map((h) => h.toLowerCase());
  const canonicalNames = new Set(['address', 'allocation', 'schedulecode', 'category', 'stakeholder']);
  const seen = new Set<string>();
  for (const name of rawHeader) {
    if (!name) return invalidHeader('Empty column name.');
    const key = canonicalNames.has(name.toLowerCase())
      ? `canonical:${name.toLowerCase()}` : `extra:${name}`;
    if (seen.has(key)) return invalidHeader(`Duplicate column: ${name}.`);
    seen.add(key);
  }
  const addressIdx = header.indexOf('address');
  const amountIdx = header.indexOf('allocation');
  const scheduleIdx = header.indexOf('schedulecode');
  const categoryIdx = header.indexOf('category');
  const stakeHolderIdx = header.indexOf('stakeholder');
  if (addressIdx === -1 || amountIdx === -1 || scheduleIdx === -1) {
    return invalidHeader('Missing required columns (address, allocation, scheduleCode).');
  }
  const extraColumns = rawHeader.flatMap((name, index) =>
    canonicalNames.has(name.toLowerCase()) ? [] : [{ index, name }],
  );

  return records.map((record): ParsedRow => {
    const rawCells = record.cells;
    const cells = rawCells.map((c) => c.trim());
    const recipientAddress = cells[addressIdx] ?? '';
    const amount = cells[amountIdx] ?? '';
    const scheduleCode = normalizeScheduleCode(cells[scheduleIdx] ?? '');
    const metadataCell = (index: number) => (
      record.quotedColumns.has(index) ? rawCells[index] : cells[index]
    ) || undefined;
    const row = {
      recipientAddress,
      amount,
      scheduleCode,
      category: metadataCell(categoryIdx),
      stakeHolder: metadataCell(stakeHolderIdx),
      extraFields: Object.fromEntries(
        extraColumns.map(({ index, name }) => [name, rawCells[index] ?? '']),
      ),
      sourceLine: record.line,
    };

    let error = record.error;
    if (!error && rawCells.length !== rawHeader.length) {
      error = `Expected ${rawHeader.length} columns, received ${rawCells.length}.`;
    }
    if (!error && !validateAddress(recipientAddress)) error = 'Invalid address format';
    if (!error && !isPositiveDecimalString(amount)) error = 'Amount must be a positive number';
    if (!error && !scheduleCode) error = 'Missing schedule code';
    if (!error) {
      const unknown = splitScheduleCode(scheduleCode).find((s) => !options.validScheduleCodes.has(s));
      if (unknown) error = `Unknown schedule code: ${unknown}`;
    }
    return error
      ? { ...row, valid: false, error: `Line ${record.line}: ${error}` }
      : { ...row, valid: true };
  });
}

function isPositiveDecimalString(value: string): boolean {
  return /^\d+(\.\d+)?$/.test(value) && /[1-9]/.test(value);
}
