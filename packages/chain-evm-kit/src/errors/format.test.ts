import { describe, expect, it } from 'vitest';
import {
  erc20Abi,
  encodeErrorResult,
  BaseError,
  ContractFunctionRevertedError,
  type Abi,
} from 'viem';
import { formatError, formatRevertError } from './format';
import safeTransferLibAbi from './abis/safe-transfer-lib-abi';

// Helpers to fabricate a viem ContractFunctionRevertedError chained inside a
// BaseError, matching what `err.walk(...)` looks for.
const wrapReverted = (
  revertError: ContractFunctionRevertedError,
): BaseError => {
  const base = new BaseError('wrapper');
  // viem's `walk` traverses `.cause`; plant the reverted error there.
  (base as { cause?: unknown }).cause = revertError;
  return base;
};

describe('formatRevertError', () => {
  const errorAbis = [erc20Abi];

  it('returns undefined when the error is not a BaseError', () => {
    expect(formatRevertError(new Error('plain'), errorAbis)).toBeUndefined();
  });

  it('returns undefined when no ContractFunctionRevertedError is in the chain', () => {
    expect(
      formatRevertError(new BaseError('no revert here'), errorAbis),
    ).toBeUndefined();
  });

  it('uses viem-decoded errorName + args when data.errorName is present', () => {
    const revert = new ContractFunctionRevertedError({
      abi: erc20Abi as Abi,
      functionName: 'transfer',
      message: 'reverted',
    });
    // Simulate viem having decoded the custom error against the called ABI.
    (revert as { data?: unknown }).data = {
      errorName: 'CustomError',
      args: [1n, 'x'],
    };
    expect(formatRevertError(wrapReverted(revert), errorAbis)).toBe(
      'Transaction reverted: CustomError(1, x)',
    );
  });

  it('formats an arg-less decoded error without parentheses', () => {
    const revert = new ContractFunctionRevertedError({
      abi: erc20Abi as Abi,
      functionName: 'transfer',
      message: 'reverted',
    });
    (revert as { data?: unknown }).data = {
      errorName: 'Paused',
      args: [],
    };
    expect(formatRevertError(wrapReverted(revert), errorAbis)).toBe(
      'Transaction reverted: Paused',
    );
  });

  it('decodes from raw bytes against the abis when data.errorName is absent', () => {
    // Cross-contract revert: viem leaves `data` undecoded and exposes `raw`.
    // The abi list must hold an ABI defining the error for decodeKnownError to hit.
    const rawAbis = [safeTransferLibAbi as Abi];
    const raw = encodeErrorResult({
      abi: safeTransferLibAbi as Abi,
      errorName: 'TransferFailed',
    });
    const revert = new ContractFunctionRevertedError({
      abi: safeTransferLibAbi as Abi,
      functionName: 'transfer',
      message: 'reverted',
    });
    (revert as { data?: unknown }).data = undefined;
    (revert as { raw?: unknown }).raw = raw;
    // Arg-less custom error → no parentheses appended.
    expect(formatRevertError(wrapReverted(revert), rawAbis)).toBe(
      'Transaction reverted: TransferFailed',
    );
  });

  it('falls back to shortMessage when nothing decodes', () => {
    const revert = new ContractFunctionRevertedError({
      abi: erc20Abi as Abi,
      functionName: 'transfer',
      message: 'reverted',
    });
    (revert as { data?: unknown }).data = undefined;
    (revert as { raw?: unknown }).raw = '0x';
    (revert as { shortMessage?: string }).shortMessage = 'short reason';
    expect(formatRevertError(wrapReverted(revert), errorAbis)).toBe(
      'short reason',
    );
  });
});

describe('formatError (total)', () => {
  it('decodes a revert just like formatRevertError', () => {
    const revert = new ContractFunctionRevertedError({
      abi: erc20Abi as Abi,
      functionName: 'transfer',
      message: 'reverted',
    });
    (revert as { data?: unknown }).data = { errorName: 'Paused', args: [] };
    expect(formatError(wrapReverted(revert), [erc20Abi])).toBe(
      'Transaction reverted: Paused',
    );
  });

  it('falls back to the raw error message for a non-revert error (always a string)', () => {
    expect(formatError(new Error('plain boom'))).toBe('plain boom');
    expect(formatError('a string')).toBe('a string');
  });
});
