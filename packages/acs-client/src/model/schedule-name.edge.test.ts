import { describe, expect, it } from 'vitest';
import { resolveScheduleName } from './schedule-name';

// Characterization tests pinning the compound-code → display-label behaviour.
// A `configuration` is one or more schedule codes joined by ':'; `nameByCode`
// maps each *individual* code to a display name.
describe('resolveScheduleName', () => {
  it('single known code → direct lookup (preserves prior behaviour)', () => {
    expect(resolveScheduleName('052c08', { '052c08': '40% lock' })).toBe(
      '40% lock',
    );
  });

  it('single unknown code → undefined (no tooltip)', () => {
    expect(resolveScheduleName('deadbe', { '052c08': '40% lock' })).toBe(
      undefined,
    );
  });

  it('compound code → joins each segment name with " · "', () => {
    expect(
      resolveScheduleName('052c08:2a473a', {
        '052c08': 'Cliff',
        '2a473a': 'Linear',
      }),
    ).toBe('Cliff · Linear');
  });

  it('compound code with one unknown segment → falls back to raw code for that segment', () => {
    expect(
      resolveScheduleName('052c08:2a473a', { '052c08': 'Cliff' }),
    ).toBe('Cliff · 2a473a');
  });

  it('compound code with every segment unknown → undefined (nothing to show)', () => {
    expect(resolveScheduleName('052c08:2a473a', {})).toBe(undefined);
    expect(
      resolveScheduleName('052c08:2a473a', { 'no-match': 'x' }),
    ).toBe(undefined);
  });

  it('empty configuration → undefined (no segments)', () => {
    // splitScheduleCode('') yields no codes → length 0 → undefined.
    expect(resolveScheduleName('', { '052c08': 'Cliff' })).toBe(undefined);
  });
});
