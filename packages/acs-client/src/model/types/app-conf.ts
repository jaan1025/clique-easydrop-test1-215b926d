import type { ConfigurationRecord } from "./configuration";

export const BATCH_STATUSES = ['Pending', 'Approved', 'Rejected'] as const;
export type BatchStatus = (typeof BATCH_STATUSES)[number];

export interface Batch {
  status: BatchStatus;
  /** **Live** schedule/configuration code (wire field for product `scheduleCode`); cleared to `''` on stream revoke. */
  configuration: string;
  root: `0x${string}`;
  audience: string;
  /** Absent on legacy-written batches — display as "—", never assume present. */
  createAt?: string;
  /** Groups batches uploaded together. */
  requestId?: string;
}

// `extra.configurations` is a MIXED-WRITER store: the legacy dashboards wrote
// bare `{ hook, proportion }` strategies (lock/penalty parameters lived only
// on-chain), so the per-hook config objects are OPTIONAL on read — readers must
// tolerate their absence (display "—" or fall back to the on-chain config).
// Legacy proportions are human percentages; configuration API proportions are raw chain units.
// Bare strategies have no encoding marker: verify against chain data before converting.
// A fallback strategy may carry zero and still receive the unmatched allocation.
export interface LockHookStrategy {
  hook: 'lockHook';
  proportion: string;
  lockHookConfig?: {
    useFixedStartTime: boolean;
    startTime: string;
    cliffValue: string;
    cliffUnit: string;
    durationValue: string;
    durationUnit: string;
    unlockInterval: string;
    startUnlockPercentage: string;
    cliffUnlockPercentage: string;
    lockAddress?: string;
  };
}

export interface TransferHookStrategy {
  hook: 'transferHook';
  proportion: string;
}

export interface LinearPenaltyHookStrategy {
  hook: 'linearPenaltyHook';
  proportion: string;
  penaltyConfig?: {
    beginTime: string;
    endTime: string;
    startPenalty: string;
    endPenalty: string;
  };
}

export interface CustomHookStrategy {
  hook: 'customHook';
  proportion: string;
  customAddress: string;
}

export type Strategy =
  | LockHookStrategy
  | TransferHookStrategy
  | LinearPenaltyHookStrategy
  | CustomHookStrategy;

/** Historical percentage-based records with nested form metadata. */
export interface LegacyConfigurationRecord {
  strategy: Strategy[];
  fallbackIdx: string;
  displayName?: string;
  description?: string;
}

/** Read boundary for app_conf and history while historical records remain stored. */
export type StoredConfigurationRecord = ConfigurationRecord | LegacyConfigurationRecord;

export interface ConfigurationVersion {
  id: string;
  kind: 'baseline' | 'update';
  savedAt: string;
  record: StoredConfigurationRecord;
  transactions: { label: string; hash: string }[];
}

export interface DeployParams {
  tokenAddress: string;
  vaultAddress: string;
  dynamicRecipient: boolean;
  isWrappedToken: boolean;
}

export interface DeploymentExtra {
  /** Product type discriminator (the kit's product-scope predicate keys off this). */
  type?: 'vesting' | 'airdrop';
  root: Record<string, Batch>;
  configurations?: Record<string, StoredConfigurationRecord>;
  configurationHistory?: Record<string, ConfigurationVersion[]>;
  displayName?: string;
  description?: string;
  version?: string;
  /** Inputs saved before funding so a draft can resume on another device. */
  deployParams?: DeployParams;
  [key: string]: unknown;
}

/**
 * Fixed vocabulary of deployment role keys. Values are chain-specific addresses
 * (EVM `0x…`, lowercased for exact-match backend lookups; or Solana base58).
 * Read them through typed accessors rather than indexing `roles` ad-hoc.
 */
export type RoleKey =
  | 'contract'
  | 'lockHook'
  | 'projectAdmin'
  | 'signer'
  // The relayer-held deployer key (backend-populated at deploy time). Solana:
  // also the authority + payer of the relay-managed LUT.
  | 'deployer'
  | 'linearPenaltyHook'
  | 'transferHook'
  | 'transferOrCoinFlipHook'
  | 'transferWithCapHook'
  // Solana-only: the project's shared Address Lookup Table (base58). Pure
  // tx-compression metadata — lets multisig admins/recipients fit lock-hook
  // claims (which can't create a LUT on the fly). Read via `solRole(roles, 'lut')`.
  | 'lut';

export interface Deployment {
  /** ACS chainId grammar (EVM numeric or `sol:<cluster>`). */
  chainId: string;
  rpcUrl: string;
  roles: Partial<Record<RoleKey, string>>;
  extra: DeploymentExtra;
}

/**
 * One org-declared EVM chain definition — a stable subset of viem's
 * `defineChain` input, stored as plain JSON under `app_conf.extra.customChains`
 * keyed by the EVM numeric chainId string. Purely frontend-consumed: ACS
 * stores/patches it blindly (no server schema), so this type IS the contract —
 * read it only through `parseCustomChains`, which drops malformed entries
 * instead of trusting the wire.
 */
export interface CustomChainRecord {
  name: string;
  nativeCurrency: { name: string; symbol: string; decimals: number };
  rpcUrls: { default: { http: string[]; webSocket?: string[] } };
  blockExplorers?: { default: { name: string; url: string } };
  /** Drives the consoles' mainnet/testnet grouping; absent ⇒ mainnet. */
  testnet?: boolean;
}

export interface AppConfExtra {
  root: Record<string, string>;
  /** ToS message template (`{address}`, `{TOS_HASH}` placeholders). */
  tosTemplate?: string;
  tosMessage?: string;
  partialClaim?: {
    url: string;
    responseMapping: string;
  };
  /** Org-level custom EVM chain registry, keyed by numeric chainId string. */
  customChains?: Record<string, CustomChainRecord>;
  [key: string]: unknown;
}

export interface AppConf {
  appId: string;
  deployments: Record<string, Deployment>;
  gated: boolean;
  uniqueDevice: boolean;
  extra: AppConfExtra;
  migrationVersion: number;
}
