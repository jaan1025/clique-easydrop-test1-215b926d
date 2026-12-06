import { describe, expect, it } from 'vitest';
import { evmKeys } from './keys';

// The kit owns the generic key slices (`all` + `erc20`). Query keys are cache
// identity, so any drift silently busts caches across consumers — pin them.
// (The Clique contract-family key shapes are pinned in
// `@airdrop/airdrop-evm`'s own keys test.)
describe('evmKeys — generic key shapes (kit)', () => {
  it('root key', () => {
    expect(evmKeys.all()).toEqual(['evm']);
  });

  it('erc20 nested keys', () => {
    const params = { chainId: 1, token: '0xt' };
    expect(evmKeys.erc20.info(params)).toEqual(['evm', 'erc20', 'info', params]);
    expect(evmKeys.erc20.balance({ ...params, account: '0xa' })).toEqual([
      'evm',
      'erc20',
      'balance',
      { ...params, account: '0xa' },
    ]);
    expect(evmKeys.erc20.symbol(params)).toEqual([
      'evm',
      'erc20',
      'symbol',
      params,
    ]);
    expect(evmKeys.erc20.totalSupply(params)).toEqual([
      'evm',
      'erc20',
      'total-supply',
      params,
    ]);
    expect(
      evmKeys.erc20.allowance({ ...params, owner: '0xo', spender: '0xs' }),
    ).toEqual([
      'evm',
      'erc20',
      'allowance',
      { ...params, owner: '0xo', spender: '0xs' },
    ]);
  });
});
