import { CsvError, parse } from 'csv-parse/browser/esm/sync';

interface CsvRecord {
  cells: string[];
  quotedColumns: Set<number>;
  /** One-based physical line where this record starts. */
  line: number;
  error?: string;
}

interface RawRecord {
  record: string[];
  raw: string;
}

/** Adapt CSV syntax and source locations to the allocation parser. */
export function parseCsvRecords(input: string): CsvRecord[] {
  const records: CsvRecord[] = [];
  let line = 1;
  let quotedColumns = new Set<number>();
  try {
    parse(input, {
      columns: false,
      bom: true,
      delimiter: ',',
      record_delimiter: ['\r\n', '\n', '\r'],
      raw: true,
      // The allocation parser reports column-count errors on individual rows.
      relax_column_count: true,
      cast(value, context) {
        if (context.quoting) quotedColumns.add(context.index);
        return value;
      },
      on_record(value) {
        // raw:true wraps the record; the package's array overload omits this shape.
        const { record, raw } = value as unknown as RawRecord;
        const result = { cells: record, quotedColumns, line };
        quotedColumns = new Set();
        // Count CRLF as one physical line, including inside quoted fields.
        // csv-parse's line counter counts embedded CRLF as two.
        line += raw.match(/\r\n|\r|\n/g)?.length ?? 0;
        if (raw.trim()) records.push(result);
        return null;
      },
    });
    return records;
  } catch (error) {
    if (!(error instanceof CsvError)) throw error;
    // Broken quoting makes subsequent record boundaries ambiguous. Reject the
    // file rather than exposing a partial set of allocations for submission.
    return [{ cells: [], quotedColumns: new Set(), line, error: syntaxErrorMessage(error) }];
  }
}

function syntaxErrorMessage(error: CsvError): string {
  const column = Number(error.column) + 1;
  switch (error.code) {
    case 'CSV_QUOTE_NOT_CLOSED':
      return `Unclosed quoted field in column ${column}.`;
    case 'INVALID_OPENING_QUOTE':
      return `Unexpected quote in unquoted column ${column}.`;
    case 'CSV_INVALID_CLOSING_QUOTE':
      return `Unexpected character after closing quote in column ${column}.`;
    default:
      return error.message;
  }
}
