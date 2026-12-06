import type { AllocationQueryParams, TxHistoryQueryParams, WalletSet } from '../model';

const ROOT = ['acs'] as const;
const ADMIN_APP_CONF = [...ROOT, 'admin', 'app-conf'] as const;
const APP_CONF_LISTS = [...ADMIN_APP_CONF, 'list'] as const;

/**
 * Query-key factory. Keys carry only the inputs each endpoint actually depends
 * on — `appId` and `deploymentId` already partition app-scoped data.
 */
export const acsKeys = {
  all: () => [...ROOT] as const,

  public: {
    all: () => [...ROOT, 'public'] as const,
    health: () => [...ROOT, 'public', 'health'] as const,
    tos: (appId: string | undefined) => [...ROOT, 'public', 'tos', appId] as const,
    deployment: (params: { appId: string | undefined; name: string | undefined }) =>
      [...ROOT, 'public', 'deployment', params] as const,
    allocationsByAddress: (params: {
      appId: string | undefined;
      deployment: string;
      address: string | undefined;
      isBoundAddress?: boolean;
    }) => [...ROOT, 'public', 'user-allocations', params] as const,
    appAllocationsByAddress: (params: {
      appId: string | undefined;
      address: string | undefined;
      deployment?: string;
      isBoundAddress?: boolean;
    }) => [...ROOT, 'public', 'all-user-allocations', params] as const,
    addressBindings: (params: {
      appId: string | undefined;
      addressHandler: string | undefined;
    }) => [...ROOT, 'public', 'address-bindings', params] as const,
    addressBindingsByAddress: (params: {
      appId: string | undefined;
      address: string | undefined;
    }) => [...ROOT, 'public', 'address-bindings-by-address', params] as const,
    allClaimQuotes: () => [...ROOT, 'public', 'claim-quote'] as const,
    // The ToS `sig` is auth, not identity — the quoted release depends only on
    // (deployment, batch, handler), so it stays OUT of the key.
    claimQuote: (
      appId: string | undefined,
      params: {
        deploymentId: string | undefined;
        batch: string | undefined;
        addressHandler: string | undefined;
        walletSet?: WalletSet;
        recipient?: string;
      },
    ) => [...ROOT, 'public', 'claim-quote', appId, params] as const,
  },

  admin: {
    all: () => [...ROOT, 'admin'] as const,
    allAppConf: () => ADMIN_APP_CONF,
    appConfLists: () => APP_CONF_LISTS,
    appConfListSignedOut: () =>
      [...APP_CONF_LISTS, 'signed-out'] as const,
    appConfList: (baseUrl: string, cacheScope: string) =>
      [...APP_CONF_LISTS, baseUrl, cacheScope] as const,
    appConf: (appId: string | undefined) => [...ADMIN_APP_CONF, appId] as const,
    allAllocations: () => [...ROOT, 'admin', 'allocations'] as const,
    allocations: (appId: string | undefined, params: AllocationQueryParams) =>
      [...ROOT, 'admin', 'allocations', appId, params] as const,
    batchStats: (appId: string | undefined) =>
      [...ROOT, 'admin', 'batch-stats', appId] as const,
    txHistory: (appId: string | undefined, params: TxHistoryQueryParams) =>
      [...ROOT, 'admin', 'tx-history', appId, params] as const,
    relayers: (appId: string | undefined) =>
      [...ROOT, 'admin', 'relayers', appId] as const,
    allTriggerClaimQuotes: () =>
      [...ROOT, 'admin', 'trigger-claim-quote'] as const,
    triggerClaimQuote: (
      appId: string | undefined,
      params: {
        deploymentId: string | undefined;
        batch: string | undefined;
        addressHandler: string | undefined;
        walletSet?: WalletSet;
        recipient?: string;
      },
    ) => [...ROOT, 'admin', 'trigger-claim-quote', appId, params] as const,
  },
} as const;
