import { describe, expect, it } from 'vitest';
import { erc20Abi, erc721Abi, erc1155Abi } from 'viem';
import { GENERIC_ERROR_ABIS } from './abis';
import safeTransferLibAbi from './abis/safe-transfer-lib-abi';

// GENERIC_ERROR_ABIS ordering is a behavioral contract: revert decoding tries
// candidates in order and returns the first ABI that decodes.

describe('GENERIC_ERROR_ABIS', () => {
  it('lists SafeTransferLib first, then ERC-20/721/1155 in that exact order', () => {
    expect(GENERIC_ERROR_ABIS).toEqual([
      safeTransferLibAbi,
      erc20Abi,
      erc721Abi,
      erc1155Abi,
    ]);
  });

  it('has exactly four candidate ABIs', () => {
    expect(GENERIC_ERROR_ABIS).toHaveLength(4);
  });
});
