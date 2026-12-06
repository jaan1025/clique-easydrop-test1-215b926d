// `lock` family barrel: the CliqueLock escrow contract functions and ABI.
// The CliqueLockHook orchestrator owns its own barrel
// (`../distributor/strategies/lock`); key slices live in `../../query/keys`.
export { default as lockAbi } from './abi';
export {
  getStream,
  validateLockAddress,
  getClaimableAmount,
  getStreamRevocation,
  type EvmStreamRevocation,
  revokeStream,
  type EvmStreamRef,
  type Stream,
} from './functions';

export {
  getLockDeploymentBlock,
  getStreamActivityLogs,
  getStreamActivityState,
  getStreamActivityBlock,
} from './functions/activity';
