// LockHook query layer — read queryOptions factories. React-free; the thin
// `use*` hooks live in `react/distributor/strategies/lock/hooks`. (Claim is no
// longer a chain-package flow — it lives in the app-layer claim facades, composing
// the raw `lockHookClaim` contract primitive directly. Preset writes go through
// the relay; the direct-wallet mutation was removed as dead.)
export {
  evmStreamIdQueryOptions,
  type EvmStreamIdData,
  type EvmStreamIdQueryKey,
  type UseStreamIdParameters,
} from './stream-id';
export {
  evmStreamPresetQueryOptions,
  type EvmStreamPresetData,
  type EvmStreamPresetQueryKey,
  type UseStreamPresetParameters,
} from './stream-preset';
export {
  evmHookStreamQueryOptions,
  type EvmHookStream,
  type EvmHookStreamResult,
  type EvmHookStreamQueryKey,
} from './hook-stream';
