import { describe, expect, it } from 'vitest';
import { TX_TYPE_OPTIONS, txTypeLabel } from './tx-type-label';

// Characterization tests for the tx-type → human label mapping. Unknown types
// fall through to the raw string (no throw, no default placeholder).
describe('txTypeLabel', () => {
  it('maps every known tx type to its display label', () => {
    expect(txTypeLabel('claim')).toBe('Claim');
    expect(txTypeLabel('withdraw')).toBe('Withdraw');
    expect(txTypeLabel('deploy-distributor')).toBe('Deploy Distributor');
    expect(txTypeLabel('pause')).toBe('Pause');
    expect(txTypeLabel('unpause')).toBe('Unpause');
    expect(txTypeLabel('set-claim-hook')).toBe('Set Claim Hook');
    expect(txTypeLabel('set-claim-root')).toBe('Set Claim Root');
    expect(txTypeLabel('set-fee')).toBe('Set Fee');
    expect(txTypeLabel('set-lock-preset')).toBe('Set Lock Preset');
    expect(txTypeLabel('set-penalty-config')).toBe('Set Penalty Config');
    expect(txTypeLabel('deploy-cliquelockhook')).toBe('Deploy Lock Hook');
    expect(txTypeLabel('deploy-linear-penalty-hook')).toBe('Deploy Penalty Hook');
    expect(txTypeLabel('deploy-transfer-hook')).toBe('Deploy Transfer Hook');
  });

  it('unknown type → returned unchanged', () => {
    expect(txTypeLabel('some-future-op')).toBe('some-future-op');
  });

  it('empty string → empty string (falls through ?? to the raw value)', () => {
    expect(txTypeLabel('')).toBe('');
  });

  it('is case-sensitive — wrong case is not mapped', () => {
    expect(txTypeLabel('Claim')).toBe('Claim'); // already capitalized, no map entry
    expect(txTypeLabel('CLAIM')).toBe('CLAIM');
  });

  it('prototype keys fall through to the raw string (null-prototype map)', () => {
    // TX_TYPE_LABELS is a null-prototype map, so a `txType` naming an
    // Object.prototype member ("toString", "constructor", …) is not resolved via
    // the prototype chain — the lookup is `undefined` and `?? txType` returns the
    // raw value.
    expect(txTypeLabel('toString')).toBe('toString');
    expect(txTypeLabel('constructor')).toBe('constructor');
    expect(txTypeLabel('hasOwnProperty')).toBe('hasOwnProperty');
  });
});

// The operations-history filter dropdown is DERIVED from the canonical TxType +
// labels (single source) — pins the exact set so a hand-typed wire-string drift
// (the kind that previously left `set-hook`/`deploy-lock-hook` filtering nothing)
// can't recur, and so options stay in sync with the table's labels.
describe('TX_TYPE_OPTIONS', () => {
  it('pins the exact filterable options (correct wire values + labels)', () => {
    expect(TX_TYPE_OPTIONS).toEqual([
      { value: 'claim', label: 'Claim' },
      { value: 'withdraw', label: 'Withdraw' },
      { value: 'deploy-distributor', label: 'Deploy Distributor' },
      { value: 'pause', label: 'Pause' },
      { value: 'unpause', label: 'Unpause' },
      { value: 'set-claim-hook', label: 'Set Claim Hook' },
      { value: 'set-claim-root', label: 'Set Claim Root' },
      { value: 'set-fee', label: 'Set Fee' },
      { value: 'deploy-cliquelockhook', label: 'Deploy Lock Hook' },
      { value: 'deploy-linear-penalty-hook', label: 'Deploy Penalty Hook' },
      { value: 'deploy-transfer-hook', label: 'Deploy Transfer Hook' },
    ]);
  });

  it("every option's label is its canonical txTypeLabel (single source)", () => {
    for (const { value, label } of TX_TYPE_OPTIONS) {
      expect(label).toBe(txTypeLabel(value));
    }
  });

  it('omits the non-filterable types (set-lock-preset / set-penalty-config)', () => {
    const values = TX_TYPE_OPTIONS.map((o) => o.value);
    expect(values).not.toContain('set-lock-preset');
    expect(values).not.toContain('set-penalty-config');
  });
});
