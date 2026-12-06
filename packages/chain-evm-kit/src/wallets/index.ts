// The `./wallets` door — the wallet-kind-aware layer that answers, per wallet
// kind (EOA / Safe): how to send a tx, how to confirm it landed, and how to
// sign an off-chain message. Publishes the high-level walletTx namespace (send /
// confirm / sendAndConfirm) + handle types, the wallet-kind predicate
// (detectEvmWalletKind), and the message-signing dispatcher (signMessage +
// assertNonEmptySignature) — the stable import point for wallet-aware operations.

import { sendTransaction } from './send';
import { confirmTransaction } from './confirm';
import { sendAndConfirm } from './send-and-confirm';

/**
 * Wallet-aware, handle-based high-level transaction API.
 *
 * - `walletTx.send`           — detect wallet kind, broadcast, return handle
 * - `walletTx.confirm`        — resolve handle → receipt (Safe-aware)
 * - `walletTx.sendAndConfirm` — full pipeline in one call
 *
 * Named `walletTx` to distinguish from the viem primitive `sendTransaction`
 * and the low-level `waitForTransactionReceipt`.
 */
export const walletTx = {
  send: sendTransaction,
  confirm: confirmTransaction,
  sendAndConfirm,
};

// Primitives + types published on this door.
export { confirmTransaction } from './confirm';
export { detectEvmWalletKind } from './detect';
export { signMessage } from './sign-message';
export { assertNonEmptySignature } from './eoa';
export type { EvmWalletKind, EvmTxHandle, EvmConfirmContext, SafeExecutionResult } from './types';
export type { EvmSignedMessage, SignMessageParams } from './types';
