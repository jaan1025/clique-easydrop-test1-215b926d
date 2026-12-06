// `eoa/` — the plain-EOA send/confirm/signMessage strategy (no special
// detection or multisig-execution machinery; the default kind). `eoaSignMessage`
// delegates to the wallet's raw off-chain `personal_sign`. `assertNonEmptySignature`
// (the empty-`0x` echo guard) is homed here — the raw-sign strategy owns it — and
// re-exported through the `../` door for the ToS leaf's degraded raw-sign path.
export { eoaSend } from './send';
export { eoaConfirm } from './confirm';
export { eoaSignMessage, assertNonEmptySignature } from './sign-message';
