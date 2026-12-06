import { assertNever, assertNotAborted } from '@airdrop/shared/utils';
import { detectEvmWalletKind } from './detect';
import { eoaSignMessage } from './eoa';
import { safeSignMessage } from './safe';
import { type EvmSignedMessage, type SignMessageParams } from './types';

/**
 * Sign `message` with whatever wallet backs `account` — the signMessage
 * counterpart of `walletTx.send` / `walletTx.confirm`.
 *
 * The strategy is chosen from the account's wallet kind, no caller flag:
 *  - `eoa` → delegate to the provided raw sign capability (off-chain personal_sign).
 *  - `safe` → `safeSignMessage`'s initiate-and-race: the wallet prompt against the
 *     EIP-1271 on-chain approval poll (may resolve the empty `'0x'`).
 *
 * Classification via `detectEvmWalletKind`. Exhaustive: adding a new
 * `EvmWalletKind` is a compile error here.
 */
export const signMessage = async (
  params: SignMessageParams,
): Promise<EvmSignedMessage> => {
  const signal = params.pollOptions?.signal;
  // Pre-detect: a canceled/superseded request must never reach an RPC probe or
  // a wallet prompt.
  assertNotAborted(signal);

  const kind = await detectEvmWalletKind(params.account, params.publicClient);

  switch (kind) {
    case 'eoa':
      return eoaSignMessage({
        message: params.message,
        signMessage: params.signMessage,
        signal,
      });
    case 'safe':
      return safeSignMessage(params);
    default:
      return assertNever(kind);
  }
};
