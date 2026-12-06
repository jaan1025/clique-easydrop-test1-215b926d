import { assertNotAborted } from '@airdrop/shared/utils';
import {
  isEip1271MessageApproved,
  waitForEip1271MessageApproval,
} from '../../signing/eip1271-message-approval';
import { type EvmSignedMessage, type SignMessageParams } from '../types';

/**
 * The `safe` wallet kind's signMessage strategy — initiate-and-race for smart
 * accounts: probe EIP-1271 once (an approval already on-chain resolves without
 * prompting), then fire the wallet prompt AND poll concurrently. Against a Safe
 * the wallet request hangs forever or echoes `'0x'` (neither settles the flow —
 * the on-chain approval poll decides), or REJECTS (a cancel / WC-expiry), which
 * fails the flow fast. A REAL signature from the wallet (off-chain Safe signing
 * that reached threshold) also wins the race.
 */
export const safeSignMessage = async (
  params: SignMessageParams,
): Promise<EvmSignedMessage> => {
  const { account, message, publicClient, signMessage, pollOptions } = params;
  const alreadyApproved: EvmSignedMessage = { signature: '0x', kind: 'safe' };

  const callerSignal = pollOptions?.signal;
  // Race-win cancel: aborting this controller stops the poll once either racer
  // settles. The caller's (possibly long-lived, shared) signal composes in via
  // `AbortSignal.any` — spec-managed linkage, no listener bookkeeping to leak.
  const raceDone = new AbortController();
  const signal = callerSignal
    ? AbortSignal.any([callerSignal, raceDone.signal])
    : raceDone.signal;

  try {
    assertNotAborted(signal);
    // Pre-prompt probe: an approval already on-chain (e.g. fresh browser with a
    // cleared cache) resolves instantly instead of leaving a dangling wallet
    // request behind.
    if (await isEip1271MessageApproved({ publicClient, verifier: account, message })) {
      return alreadyApproved;
    }
    // The caller may have aborted while the probe was in flight — still pre-prompt.
    assertNotAborted(signal);

    const walletSignature = new Promise<EvmSignedMessage>((resolve, reject) => {
      signMessage(message).then(
        (signature) => {
          if (signature && signature !== '0x') resolve({ signature, kind: 'safe' });
          // '0x' echo: ignore — the on-chain approval poll decides.
        },
        // Surface the rejection (e.g. a Safe-side CANCEL) so the flow fails fast
        // instead of polling to the 5h timeout.
        //
        // TODO(safe-tx-fail): a Safe tx that EXECUTES then REVERTS
        // (`ExecutionFailure`) is still not caught here — it only surfaces as the
        // 5h poll timeout. Detect it via the on-chain `ExecutionFailure` event
        // (the WC promise can't represent Safe multisig completion — Safe's own
        // open bug, safe-wallet-monorepo#7178).
        reject,
      );
    });

    const onchainApproval = waitForEip1271MessageApproval({
      publicClient,
      verifier: account,
      message,
      pollOptions: { ...pollOptions, signal },
    }).then(() => alreadyApproved);

    return await Promise.race([walletSignature, onchainApproval]);
  } finally {
    raceDone.abort();
  }
};
