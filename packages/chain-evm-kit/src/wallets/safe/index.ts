// `safe/` — all Safe-multisig-specific machinery for the EVM wallet pipeline, in
// two levels:
//   - handle-level strategy quartet (this dir): `isSafeAccount`, `safeSend`,
//     `safeConfirm`, `safeSignMessage` — what the wallet dispatchers wire in.
//     (`safeSend` keeps its body: the fromBlock capture + revert-decoded
//     broadcast IS the handle assembly; the raw submit primitive is the shared
//     `errors/catchRevert`, so there is nothing Safe-specific to push down.)
//     `safeSignMessage` drives the EIP-1271 approval mechanism
//     (`../../signing/eip1271-message-approval`) via its initiate-and-race.
//   - Safe domain machinery (`primitives/`): the execution-event watcher, the
//     composed confirm, and the threshold-probe detection.
//     (Solana mirror: `wallets/squadsx/`.)
export { isSafeAccount } from './primitives/detect';
export { safeSend } from './send';
export { safeConfirm } from './confirm';
export { safeSignMessage } from './sign-message';
