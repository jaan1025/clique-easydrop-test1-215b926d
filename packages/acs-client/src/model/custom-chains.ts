import { isEvmChainId } from './chain';
import { patchOp } from './json/patch';
import type { JsonPatchOp } from './types/json-patch';
import type { AppConfExtra, CustomChainRecord } from './types/app-conf';

// ACS stores `extra.customChains` blindly (no server schema), so this parser is
// the shape's only guard. Tolerant by design: a malformed entry is dropped, it
// must never brick the reader (mixed-writer lesson — configurations proportion).

const isNonEmptyString = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0;

const isHttpUrl = (v: unknown): v is string =>
  isNonEmptyString(v) && (v.startsWith('http://') || v.startsWith('https://'));

const isWsUrl = (v: unknown): v is string =>
  isNonEmptyString(v) && (v.startsWith('ws://') || v.startsWith('wss://'));

const parseRecord = (value: unknown): CustomChainRecord | undefined => {
  if (typeof value !== 'object' || value === null) return undefined;
  const v = value as Record<string, unknown>;

  if (!isNonEmptyString(v.name)) return undefined;

  const currency = v.nativeCurrency as Record<string, unknown> | undefined;
  if (
    typeof currency !== 'object' ||
    currency === null ||
    !isNonEmptyString(currency.name) ||
    !isNonEmptyString(currency.symbol) ||
    typeof currency.decimals !== 'number' ||
    !Number.isInteger(currency.decimals) ||
    currency.decimals < 0 ||
    currency.decimals > 255
  ) {
    return undefined;
  }

  const rpcDefault = (v.rpcUrls as Record<string, unknown> | undefined)
    ?.default as Record<string, unknown> | undefined;
  const http = rpcDefault?.http;
  if (!Array.isArray(http) || http.length === 0 || !http.every(isHttpUrl)) {
    return undefined;
  }
  const webSocket = rpcDefault?.webSocket;
  if (
    webSocket !== undefined &&
    (!Array.isArray(webSocket) || !webSocket.every(isWsUrl))
  ) {
    return undefined;
  }

  const explorerDefault = (
    v.blockExplorers as Record<string, unknown> | undefined
  )?.default as Record<string, unknown> | undefined;
  if (v.blockExplorers !== undefined) {
    if (
      typeof explorerDefault !== 'object' ||
      explorerDefault === null ||
      !isNonEmptyString(explorerDefault.name) ||
      !isHttpUrl(explorerDefault.url)
    ) {
      return undefined;
    }
  }

  if (v.testnet !== undefined && typeof v.testnet !== 'boolean') {
    return undefined;
  }

  return {
    name: v.name,
    nativeCurrency: {
      name: currency.name as string,
      symbol: currency.symbol as string,
      decimals: currency.decimals,
    },
    rpcUrls: {
      default: {
        http: http as string[],
        ...(webSocket !== undefined ? { webSocket: webSocket as string[] } : {}),
      },
    },
    ...(explorerDefault
      ? {
          blockExplorers: {
            default: {
              name: explorerDefault.name as string,
              url: explorerDefault.url as string,
            },
          },
        }
      : {}),
    ...(v.testnet !== undefined ? { testnet: v.testnet } : {}),
  };
};

/**
 * The only sanctioned reader of `extra.customChains`. Re-validates every entry
 * from `unknown` (the wire type is a promise, not a guarantee): keys must be
 * EVM numeric chainIds (custom Solana clusters don't exist — the Solana set is
 * closed), values must satisfy `CustomChainRecord`. Malformed entries are
 * dropped, never thrown on.
 */
export const parseCustomChains = (
  extra: Pick<AppConfExtra, 'customChains'> | undefined,
): Record<string, CustomChainRecord> => {
  const raw = extra?.customChains;
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  const out: Record<string, CustomChainRecord> = {};
  for (const [chainId, value] of Object.entries(raw)) {
    if (!isEvmChainId(chainId)) continue;
    const record = parseRecord(value);
    if (record) out[chainId] = record;
  }
  return out;
};

/**
 * Ops to create-or-replace one custom chain. JSON-Patch `add` on a missing
 * PARENT fails server-side, so the first-ever write must materialise the
 * `/extra/customChains` container — pass the CURRENT extra so the builder can
 * decide. (`add` on an existing path replaces: edit = overwrite for free.)
 */
export const upsertCustomChainOps = (
  extra: Pick<AppConfExtra, 'customChains'> | undefined,
  chainId: string,
  record: CustomChainRecord,
): JsonPatchOp[] => {
  const hasContainer =
    typeof extra?.customChains === 'object' && extra.customChains !== null;
  return [
    ...(hasContainer ? [] : [patchOp('add', '/extra/customChains', {})]),
    patchOp('add', `/extra/customChains/${chainId}`, record),
  ];
};

export const removeCustomChainOps = (chainId: string): JsonPatchOp[] => [
  patchOp('remove', `/extra/customChains/${chainId}`),
];
