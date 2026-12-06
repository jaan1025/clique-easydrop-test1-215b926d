// `lock-hook` family barrel: the CliqueLockHook orchestrator ABI + functions
// (stream id / preset reads, and the lock-hook `claim` that forwards the
// vested portion of an existing on-chain stream). Preset WRITES go through the
// relay (backend set-preset) — the direct-wallet write path was removed as dead.
export { default as lockHookAbi } from './abi';
export {
  getStreamId,
  getStreamPreset,
  claim as lockHookClaim,
  type StreamPreset,
} from './functions';

export {
  getHookStream,
  type EvmHookStream,
  type EvmHookStreamResult,
  type EvmHookStreamParams,
} from './functions/hook-stream';
