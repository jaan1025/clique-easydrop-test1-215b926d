import { describe, expect, it } from 'vitest';
import { saturatingSub } from './saturating-sub';

describe('saturatingSub', () => {
  it('subtracts when the minuend covers the subtrahend', () => {
    expect(saturatingSub(18n, 16n)).toBe(2n);
  });

  it('propagates undefined from either operand', () => {
    expect(saturatingSub(undefined, 16n)).toBeUndefined();
    expect(saturatingSub(18n, undefined)).toBeUndefined();
    expect(saturatingSub(undefined, undefined)).toBeUndefined();
  });

  it('floors at zero instead of going negative', () => {
    expect(saturatingSub(18n, 19n)).toBe(0n);
  });

  it('handles the exact-zero boundary', () => {
    expect(saturatingSub(18n, 18n)).toBe(0n);
  });
});
