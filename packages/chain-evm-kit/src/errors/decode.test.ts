import { describe, expect, it } from 'vitest';
import { erc20Abi, encodeFunctionData } from 'viem';
import { decodeInputData } from './decode';

describe('decodeInputData', () => {
  it('decodes a well-formed calldata blob into functionName + args', () => {
    const data = encodeFunctionData({
      abi: erc20Abi,
      functionName: 'transfer',
      args: ['0x000000000000000000000000000000000000dEaD', 123n],
    });
    const result = decodeInputData(data, erc20Abi);
    expect(result.functionName).toBe('transfer');
    expect(result.args).toEqual([
      '0x000000000000000000000000000000000000dEaD',
      123n,
    ]);
  });

  it('decodes a zero-arg-shape call (approve) preserving bigint args', () => {
    const data = encodeFunctionData({
      abi: erc20Abi,
      functionName: 'approve',
      args: ['0x000000000000000000000000000000000000dEaD', 0n],
    });
    const result = decodeInputData(data, erc20Abi);
    expect(result.functionName).toBe('approve');
    expect(result.args).toEqual([
      '0x000000000000000000000000000000000000dEaD',
      0n,
    ]);
  });

  it('returns {undefined, []} for an unknown selector (swallowed error)', () => {
    expect(decodeInputData('0xdeadbeef', erc20Abi)).toEqual({
      functionName: undefined,
      args: [],
    });
  });

  it('returns {undefined, []} for empty calldata', () => {
    expect(decodeInputData('0x', erc20Abi)).toEqual({
      functionName: undefined,
      args: [],
    });
  });

  it('returns {undefined, []} for a known selector with truncated args', () => {
    // transfer selector but missing the encoded args → decode throws → swallowed.
    expect(decodeInputData('0xa9059cbb', erc20Abi)).toEqual({
      functionName: undefined,
      args: [],
    });
  });
});
