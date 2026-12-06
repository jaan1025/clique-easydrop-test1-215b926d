import { describe, expect, it } from 'vitest';
import { airdropEvmKeys } from './keys';

// The Clique contract-family key shapes — pinned independently of the kit's
// generic slices (which are tested in `@airdrop/chain-evm-kit`'s own keys test).
// Query keys are cache identity, so any drift silently busts caches across the
// (un-migrated) consumers; these must produce the SAME arrays as the legacy
// flat registry.
describe('airdropEvmKeys — Clique contract-family key shapes', () => {
  it('root key', () => {
    expect(airdropEvmKeys.all()).toEqual(['evm']);
  });

  it('distributor merkleRoot key', () => {
    const params = {
      chainId: 1,
      appId: 'a',
      deployment: 'd',
      batch: 'b',
      handler: '0x1',
    };
    expect(airdropEvmKeys.merkleRoot(params)).toEqual([
      'evm',
      'merkle-root',
      params,
    ]);
  });

  it('lock stream key', () => {
    const params = { chainId: 1, lock: '0xl', streamId: '7' };
    expect(airdropEvmKeys.stream(params)).toEqual(['evm', 'stream', params]);
  });

  it('lock streamRevocation key', () => {
    const params = { chainId: 1, lock: '0xl', streamId: '152' };
    expect(airdropEvmKeys.streamRevocation(params)).toEqual([
      'evm',
      'stream-revocation',
      params,
    ]);
  });

  it('lock-hook streamPreset key', () => {
    const params = {
      lockHook: '0xlh',
      distributor: '0xd',
      chainId: 1,
      configurationId: '0xc',
    };
    expect(airdropEvmKeys.streamPreset(params)).toEqual([
      'evm',
      'stream-preset',
      params,
    ]);
  });

  it('configuration + transferCap keys', () => {
    expect(
      airdropEvmKeys.transferCap({
        chainId: 1,
        transferWithCapHook: '0xtc',
        distributor: '0xd',
        configurationId: '0xc',
      }),
    ).toEqual([
      'evm',
      'transfer-cap',
      {
        chainId: 1,
        transferWithCapHook: '0xtc',
        distributor: '0xd',
        configurationId: '0xc',
      },
    ]);

    const configurationParams = {
      chainId: 1,
      distributor: '0xd',
      merkleRoot: '0xr',
      configurationIndex: 0,
      linearPenaltyHook: '0xlp',
      lockHook: '0xlh',
      transferOrCoinFlipHook: '0xcf',
      transferWithCapHook: '0xtc',
    };
    expect(airdropEvmKeys.configuration(configurationParams)).toEqual([
      'evm',
      'configuration',
      configurationParams,
    ]);
  });
});

// [L0 completeness] Every remaining `airdropEvmKeys` factory pinned byte-exactly,
// so the full cache-identity registry is frozen before the L2 internal re-home
// (which regroups the slice sources but must keep every tuple identical). Fixed
// dummy params; each keyed slice is `['evm', <tag>, params]` with params passed
// through whole (never restructured).
describe('airdropEvmKeys — remaining factories (full registry pin)', () => {
  it('distributor list-scope keys (no params)', () => {
    expect(airdropEvmKeys.allConsumption()).toEqual(['evm', 'consumption']);
    expect(airdropEvmKeys.allConfigurationIds()).toEqual([
      'evm',
      'configuration-ids',
    ]);
    expect(airdropEvmKeys.allFeeModes()).toEqual(['evm', 'fee-mode']);
    expect(airdropEvmKeys.allFixedFees()).toEqual(['evm', 'fixed-fee']);
    expect(airdropEvmKeys.allSingleTierFeeRates()).toEqual([
      'evm',
      'single-tier-fee-rate',
    ]);
  });

  it('distributor consumption key', () => {
    const params = {
      chainId: 1,
      appId: 'app',
      deployment: 'dep',
      batch: 'batch',
      merkleRoot:
        '0x4444444444444444444444444444444444444444444444444444444444444444',
      handler: '0x1111111111111111111111111111111111111111',
      distributor: '0x2222222222222222222222222222222222222222',
    };
    expect(airdropEvmKeys.consumption(params)).toEqual([
      'evm',
      'consumption',
      params,
    ]);
  });

  it('distributor claimedTransactionHash key', () => {
    const params = {
      chainId: 1,
      appId: 'app',
      deployment: 'dep',
      batch: 'batch',
      recipient: '0x5555555555555555555555555555555555555555',
      distributor: '0x2222222222222222222222222222222222222222',
    };
    expect(airdropEvmKeys.claimedTransactionHash(params)).toEqual([
      'evm',
      'claimed-transaction-hash',
      params,
    ]);
  });

  it('distributor configurationIds key', () => {
    const params = {
      chainId: 1,
      distributor: '0x2222222222222222222222222222222222222222',
      root: '0x3333333333333333333333333333333333333333333333333333333333333333',
    };
    expect(airdropEvmKeys.configurationIds(params)).toEqual([
      'evm',
      'configuration-ids',
      params,
    ]);
  });

  it('distributor single-address reads (vault/token/active/dynamicRecipient)', () => {
    const params = {
      chainId: 1,
      distributor: '0x2222222222222222222222222222222222222222',
    };
    expect(airdropEvmKeys.vault(params)).toEqual(['evm', 'vault', params]);
    expect(airdropEvmKeys.token(params)).toEqual(['evm', 'token', params]);
    expect(airdropEvmKeys.active(params)).toEqual(['evm', 'active', params]);
    expect(airdropEvmKeys.dynamicRecipient(params)).toEqual([
      'evm',
      'dynamic-recipient',
      params,
    ]);
  });

  it('distributor per-root fee reads (feeMode/fixedFee/singleTierFeeRate)', () => {
    const params = {
      chainId: 1,
      distributor: '0x2222222222222222222222222222222222222222',
      root: '0x3333333333333333333333333333333333333333333333333333333333333333',
    };
    expect(airdropEvmKeys.feeMode(params)).toEqual(['evm', 'fee-mode', params]);
    expect(airdropEvmKeys.fixedFee(params)).toEqual([
      'evm',
      'fixed-fee',
      params,
    ]);
    expect(airdropEvmKeys.singleTierFeeRate(params)).toEqual([
      'evm',
      'single-tier-fee-rate',
      params,
    ]);
  });

  it('distributor merkleRoot key with all dimensions', () => {
    const params = {
      chainId: 1,
      appId: 'app',
      deployment: 'dep',
      batch: 'batch',
      handler: '0x1111111111111111111111111111111111111111',
    };
    expect(airdropEvmKeys.merkleRoot(params)).toEqual([
      'evm',
      'merkle-root',
      params,
    ]);
  });

  it('lock claimableAmount key', () => {
    const params = {
      chainId: 1,
      lock: '0x6666666666666666666666666666666666666666',
      streamIdentifier: 'stream-identifier',
    };
    expect(airdropEvmKeys.claimableAmount(params)).toEqual([
      'evm',
      'claimable-amount',
      params,
    ]);
  });

  it('lock-hook streamId key', () => {
    const params = {
      chainId: 1,
      lockHook: '0x7777777777777777777777777777777777777777',
      distributor: '0x2222222222222222222222222222222222222222',
      root: '0x3333333333333333333333333333333333333333333333333333333333333333',
      recipient: '0x5555555555555555555555555555555555555555',
    };
    expect(airdropEvmKeys.streamId(params)).toEqual([
      'evm',
      'stream-id',
      params,
    ]);
  });

});
