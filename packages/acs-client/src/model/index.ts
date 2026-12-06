// The curated `@airdrop/acs-client/model` public surface — the pure wire model +
// classification grammar + byte contracts. Imports NOTHING from `../transport`,
// `../actions`, `../query`, `../react` (verifiable, one-directional). Named
// re-exports only.

// Wire types
export type {
  AppConf,
  Deployment,
  DeploymentExtra,
  DeployParams,
  AppConfExtra,
  CustomChainRecord,
  Batch,
  BatchStatus,
  StoredConfigurationRecord,
  LegacyConfigurationRecord,
  ConfigurationVersion,
  Strategy,
  LockHookStrategy,
  TransferHookStrategy,
  LinearPenaltyHookStrategy,
  CustomHookStrategy,
  RoleKey,
  Allocation,
  AllocationExtra,
  AllocationResponse,
  AllocationSortKey,
  AllocationSortOrder,
  AllocationInitParams,
  AllocationQueryParams,
  WalletSet,
  WalletEntry,
  AddressBindingResult,
  TxStatus,
  TxType,
  TxHistoryRecord,
  TxHistoryResponse,
  TxHistoryFilters,
  TxHistoryQueryParams,
  BatchStat,
  SingleBatchStat,
  SingleScheduleStat,
  RelayerResponse,
  FeeMode,
  SupportedChain,
  HealthResponse,
  ToSResponse,
  JsonPatchOp,
  ParsedRow,
  ParseCsvOptions,
  CsvRowInput,
} from "./types"
export { BATCH_STATUSES } from "./types"
export { ACS_PERMISSIONS, hasAcsPermission, type AcsPermission } from "./acs-permission"

// Chain classification (the single classification point)
export type { ChainKind } from "./chain"
export { resolveChainKind, isEvmChainId, isSolanaChainId } from "./chain"

// Per-chain address equality (ChainKind-dispatched)
export { addressesMatch } from "./address-match"

// Address normalization + format predicates
export {
  normalizeEvmAddress,
  withNormalizedAddresses,
  isEvmAddress,
  isSolanaAddressFormat,
  isWalletAddress,
} from "./address"

export { toWireScope, type WireScope, type OrgScope } from "./scope/wire-scope"

// JSON-Patch helpers
export { patchOp, escapeJsonPointerSegment, batchRootPath, configurationsPath } from "./json"

// Allocation byte contracts (CSV build/parse + schedule-code)
export {
  buildCsv,
  deriveBatchName,
  CSV_HEADER,
  buildMerkleLeafTemplate,
  PRIMARY_KEY,
  parseCsv,
  dedupeAndSumRows,
  normalizeScheduleCode,
  splitScheduleCode,
} from "./allocation"

// StoredConfigurationRecord helpers
export { configFixedStart } from "./configuration"

// Schedule-code display-name resolution (compound-code aware)
export { resolveScheduleName } from "./schedule-name"

// Tx-type → human display label + the canonical filter-dropdown options
export { txTypeLabel, TX_TYPE_OPTIONS } from "./tx-type-label"

// ToS message byte contract
export { buildToSMessage, buildTosHash } from "./tos-message"

// Deployment product (airdrop vs vesting) classification — the product-scope
// convention (`type !== "vesting"` ⇒ airdrop) the consoles key off.
export {
  resolveDeploymentProduct,
  isAirdropDeployment,
  isVestingDeployment,
  type DeploymentProduct,
} from "./deployment-product"

// Org-level custom EVM chain registry (`extra.customChains`) — tolerant reader
// + the JSON-Patch op builders that own the wire paths.
export { parseCustomChains, upsertCustomChainOps, removeCustomChainOps } from "./custom-chains"

export type {
  ConfigurationLockPreset,
  ConfigurationPenaltyConfig,
  ConfigurationRecordStrategy,
  ConfigurationRecord,
  ConfigurationTransaction,
} from "./types/configuration"

export type { AppScope, DeploymentScope, ReadAppScope } from "./scope/resource-scope"
