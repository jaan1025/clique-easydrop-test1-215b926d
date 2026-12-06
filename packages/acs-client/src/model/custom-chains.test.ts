import { describe, expect, it } from 'vitest';
import {
  parseCustomChains,
  removeCustomChainOps,
  upsertCustomChainOps,
} from './custom-chains';
import type { CustomChainRecord } from './types/app-conf';

const warden: CustomChainRecord = {
  name: 'Warden Protocol',
  nativeCurrency: { name: 'Warden', symbol: 'WARD', decimals: 18 },
  rpcUrls: {
    default: {
      http: ['https://evm.wardenprotocol.org/'],
      webSocket: ['wss://evm-ws.wardenprotocol.org/'],
    },
  },
  blockExplorers: {
    default: {
      name: 'Warden Protocol Explorer',
      url: 'https://explorer.wardenprotocol.org/',
    },
  },
};

describe('parseCustomChains (tolerant reader)', () => {
  it('parses a well-formed record, round-tripping every field', () => {
    expect(parseCustomChains({ customChains: { '8765': warden } })).toEqual({
      '8765': warden,
    });
  });

  it('round-trips the testnet flag and rejects non-boolean values for it', () => {
    const testnetChain = { ...warden, testnet: true };
    expect(
      parseCustomChains({
        customChains: {
          '9191': testnetChain,
          '9192': { ...warden, testnet: 'yes' } as never,
        },
      }),
    ).toEqual({ '9191': testnetChain });
  });

  it('accepts a minimal record (no webSocket, no blockExplorers)', () => {
    const minimal: CustomChainRecord = {
      name: 'Bare Chain',
      nativeCurrency: { name: 'Bare', symbol: 'BARE', decimals: 18 },
      rpcUrls: { default: { http: ['https://rpc.bare.example'] } },
    };
    expect(parseCustomChains({ customChains: { '424242': minimal } })).toEqual(
      { '424242': minimal },
    );
  });

  it('returns {} for absent / null / array-shaped containers', () => {
    expect(parseCustomChains(undefined)).toEqual({});
    expect(parseCustomChains({})).toEqual({});
    expect(
      parseCustomChains({ customChains: null as never }),
    ).toEqual({});
    expect(parseCustomChains({ customChains: [] as never })).toEqual({});
  });

  it('drops entries under non-EVM chainId keys', () => {
    expect(
      parseCustomChains({
        customChains: {
          'sol:mainnet': warden,
          '0x1': warden,
          '': warden,
          '8765': warden,
        },
      }),
    ).toEqual({ '8765': warden });
  });

  it('drops malformed entries without dropping the valid siblings', () => {
    const malformed = [
      null,
      'string',
      {},
      { ...warden, name: '' },
      { ...warden, nativeCurrency: { name: 'x', symbol: 'X' } }, // no decimals
      { ...warden, nativeCurrency: { name: 'x', symbol: 'X', decimals: 1.5 } },
      { ...warden, nativeCurrency: { name: 'x', symbol: 'X', decimals: 256 } },
      { ...warden, rpcUrls: { default: { http: [] } } },
      { ...warden, rpcUrls: { default: { http: ['ftp://x'] } } },
      { ...warden, rpcUrls: { default: { http: 'https://x' } } },
      { ...warden, rpcUrls: {} },
      { ...warden, rpcUrls: { default: { http: ['https://x'], webSocket: ['http://x'] } } },
      { ...warden, blockExplorers: { default: { name: 'E' } } }, // no url
      { ...warden, blockExplorers: {} },
    ];
    const container = Object.fromEntries([
      ...malformed.map((m, i) => [String(100 + i), m] as const),
      ['8765', warden] as const,
    ]);
    expect(parseCustomChains({ customChains: container as never })).toEqual({
      '8765': warden,
    });
  });

  it('strips unknown extra keys from a valid record (canonical output)', () => {
    const noisy = { ...warden, futureField: 'ignore me' };
    expect(
      parseCustomChains({ customChains: { '8765': noisy as never } }),
    ).toEqual({ '8765': warden });
  });
});

describe('upsertCustomChainOps / removeCustomChainOps', () => {
  it('materialises the container on first write', () => {
    expect(upsertCustomChainOps(undefined, '8765', warden)).toEqual([
      { op: 'add', path: '/extra/customChains', value: {} },
      { op: 'add', path: '/extra/customChains/8765', value: warden },
    ]);
    expect(upsertCustomChainOps({}, '8765', warden)).toEqual([
      { op: 'add', path: '/extra/customChains', value: {} },
      { op: 'add', path: '/extra/customChains/8765', value: warden },
    ]);
  });

  it('writes a single op when the container exists (add = replace on edit)', () => {
    expect(
      upsertCustomChainOps({ customChains: {} }, '8765', warden),
    ).toEqual([{ op: 'add', path: '/extra/customChains/8765', value: warden }]);
    expect(
      upsertCustomChainOps({ customChains: { '8765': warden } }, '8765', warden),
    ).toEqual([{ op: 'add', path: '/extra/customChains/8765', value: warden }]);
  });

  it('builds the remove op', () => {
    expect(removeCustomChainOps('8765')).toEqual([
      { op: 'remove', path: '/extra/customChains/8765' },
    ]);
  });
});
