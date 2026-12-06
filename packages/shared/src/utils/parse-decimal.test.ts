import { describe, expect, it } from 'vitest';
import { parseDecimalAmount } from './token-display';

/**
 * BYTE-CRITICAL golden for `parseDecimalAmount`.
 *
 * This primitive is a from-scratch, chain-dep-free reimplementation of viem
 * `parseUnits` (`@airdrop/shared` may not import viem). Its output is destined to
 * become a relay **idempotency key** (the fee-codec encodes amounts the relay
 * later truncates with `with_scale(0)`), so it must be **byte-identical** to
 * viem `parseUnits` for every shape the call sites can pass.
 *
 * Every expected `bigint` below was cross-checked against the real viem
 * `parseUnits(value, decimals)` (viem 2.x, `_esm/utils/unit/parseUnits.js`) by
 * executing it directly — not from memory. The literals here ARE that ground
 * truth pinned in place.
 *
 * IMPORTANT — viem ROUNDS, it does NOT truncate. When the fractional part has
 * more digits than `decimals`, viem applies **round-half-up** at the
 * `decimals`-th fractional position (and carries into the integer part on a
 * `…9` overflow). The pre-existing Solana fee leaf `decimalToScaled` truncated
 * instead; that path is NOT viem-equivalent and is deliberately a separate
 * (Solana-only) contract. This shared primitive matches the EVM viem path,
 * which is the idempotency-key path — so it rounds.
 */
describe('parseDecimalAmount — viem `parseUnits` byte-equivalence', () => {
  it('integer, full padding to decimals', () => {
    // viem parseUnits("100", 18)
    expect(parseDecimalAmount('100', 18)).toBe(100_000000000000000000n);
    // viem parseUnits("420", 9)
    expect(parseDecimalAmount('420', 9)).toBe(420000000000n);
    // viem parseUnits("1", 9)
    expect(parseDecimalAmount('1', 9)).toBe(1000000000n);
  });

  it('simple fraction, pads right to decimals', () => {
    // viem parseUnits("1.5", 18)
    expect(parseDecimalAmount('1.5', 18)).toBe(1500000000000000000n);
    // viem parseUnits("0.05", 18) — the live single-tier fee-rate WAD case
    expect(parseDecimalAmount('0.05', 18)).toBe(50000000000000000n);
    // viem parseUnits("0.1", 18) — 10% proportion → 1e17 WAD
    expect(parseDecimalAmount('0.1', 18)).toBe(100000000000000000n);
  });

  it('fewer fractional digits than decimals → right-pad with zeros', () => {
    // viem parseUnits("1.5", 4)
    expect(parseDecimalAmount('1.5', 4)).toBe(15000n);
    // viem parseUnits("123", 6)
    expect(parseDecimalAmount('123', 6)).toBe(123000000n);
  });

  it('MORE fractional digits than decimals → ROUND HALF-UP (not truncate)', () => {
    // viem parseUnits("1.999999999", 4) === 20000n.
    // Truncation would give 19999n — viem rounds the dropped "99999" up,
    // which carries all the way into the integer part (1.9999… → 2.0000).
    expect(parseDecimalAmount('1.999999999', 4)).toBe(20000n);
    // viem parseUnits("1.1234567899", 9) === 1123456790n (NOT 1123456789n).
    // This is exactly the case the Solana leaf truncates to 1123456789n;
    // the two contracts diverge by design.
    expect(parseDecimalAmount('1.1234567899', 9)).toBe(1123456790n);
    // viem parseUnits("1.123456789", 6) === 1123457n (rounds "789" up).
    expect(parseDecimalAmount('1.123456789', 6)).toBe(1123457n);
    // viem parseUnits("9.9999", 2) === 1000n — round-up carries into integer.
    expect(parseDecimalAmount('9.9999', 2)).toBe(1000n);
    // viem parseUnits("9.99", 2) === 999n — exact, no rounding needed.
    expect(parseDecimalAmount('9.99', 2)).toBe(999n);
    // viem parseUnits("9.96", 2) === 996n — third digit 6 does NOT round the
    // second-place "6" up here because the rounded unit is "6.0" → 6.
    expect(parseDecimalAmount('9.96', 2)).toBe(996n);
    // viem parseUnits("0.000001", 6) === 1n; one more zero rounds to 0.
    expect(parseDecimalAmount('0.000001', 6)).toBe(1n);
    // viem parseUnits("0.0000001", 6) === 0n (rounds down).
    expect(parseDecimalAmount('0.0000001', 6)).toBe(0n);
    // viem parseUnits("0.999999999999999999", 18) === itself (exact, 18 digits).
    expect(parseDecimalAmount('0.999999999999999999', 18)).toBe(
      999999999999999999n,
    );
  });

  it('decimals = 0 → rounds the whole fraction (half-up) into the integer', () => {
    // viem parseUnits("100", 0)
    expect(parseDecimalAmount('100', 0)).toBe(100n);
    // viem parseUnits("0.5", 0) === 1n (Math.round(.5) = 1)
    expect(parseDecimalAmount('0.5', 0)).toBe(1n);
    // viem parseUnits("0.4", 0) === 0n
    expect(parseDecimalAmount('0.4', 0)).toBe(0n);
    // viem parseUnits("0.49", 0) === 0n
    expect(parseDecimalAmount('0.49', 0)).toBe(0n);
    // viem parseUnits("1.5", 0) === 2n
    expect(parseDecimalAmount('1.5', 0)).toBe(2n);
    // viem parseUnits("2.5", 0) === 3n (round-half-up, not banker's rounding)
    expect(parseDecimalAmount('2.5', 0)).toBe(3n);
  });

  it('"0" and "0.0" → 0n', () => {
    // viem parseUnits("0", 18) / parseUnits("0.0", 18)
    expect(parseDecimalAmount('0', 18)).toBe(0n);
    expect(parseDecimalAmount('0.0', 18)).toBe(0n);
    expect(parseDecimalAmount('0', 0)).toBe(0n);
  });

  it('empty string → 0n (matches viem; call sites also pre-map blank → "0")', () => {
    // viem parseUnits("", 18) === 0n (regex [0-9]* allows the empty integer).
    expect(parseDecimalAmount('', 18)).toBe(0n);
    expect(parseDecimalAmount('', 9)).toBe(0n);
  });

  it('leading / trailing zeros are normalized away', () => {
    // viem parseUnits("01.50", 18) === 1.5e18 (leading int zero + trailing frac
    // zero both trimmed).
    expect(parseDecimalAmount('01.50', 18)).toBe(1500000000000000000n);
  });

  it('bare leading / trailing dot (".5", "5.")', () => {
    // viem parseUnits(".5", 18) === 5e17 (empty integer part is legal).
    expect(parseDecimalAmount('.5', 18)).toBe(500000000000000000n);
    // viem parseUnits("5.", 18) === 5e18 (empty fraction part is legal).
    expect(parseDecimalAmount('5.', 18)).toBe(5000000000000000000n);
  });

  it('very large value — no float precision loss (assembled from digit strings)', () => {
    // viem parseUnits("1234567.891234567891234567", 18) — 18 frac digits exact.
    expect(parseDecimalAmount('1234567.891234567891234567', 18)).toBe(
      1234567891234567891234567n,
    );
    // viem parseUnits("12345678901234567890", 18) — 20-digit integer.
    expect(parseDecimalAmount('12345678901234567890', 18)).toBe(
      12345678901234567890000000000000000000n,
    );
  });

  it('negatives are honored (viem allows them) though no call site passes one', () => {
    // viem parseUnits("-1.5", 18) === -1.5e18. The fee-codec (`orZero`,
    // non-negative fee fields) and TopUpAmountModal (`z.number().positive()`)
    // never emit a leading "-", but the primitive must not silently corrupt one
    // if it ever appears, so the sign is preserved to stay viem-faithful.
    expect(parseDecimalAmount('-1.5', 18)).toBe(-1500000000000000000n);
    expect(parseDecimalAmount('-0.05', 18)).toBe(-50000000000000000n);
  });

  it('malformed input throws (matches viem InvalidDecimalNumberError)', () => {
    // viem rejects anything outside /^(-?)([0-9]*)\.?([0-9]*)$/ by throwing.
    // The call sites guard: TopUpAmountModal try/catch → "Invalid amount"
    // toast; the fee-codec only ever receives digit strings. We mirror viem's
    // reject (throw) rather than coercing, so a malformed idempotency key can
    // never be silently fabricated.
    expect(() => parseDecimalAmount('abc', 18)).toThrow();
    expect(() => parseDecimalAmount('1.2.3', 18)).toThrow();
    expect(() => parseDecimalAmount('1e3', 18)).toThrow();
    expect(() => parseDecimalAmount('0x10', 18)).toThrow();
    expect(() => parseDecimalAmount('  1.5  ', 18)).toThrow();
    expect(() => parseDecimalAmount(' ', 18)).toThrow();
  });
});
