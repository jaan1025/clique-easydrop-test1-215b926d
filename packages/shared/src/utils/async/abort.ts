/**
 * The canonical abort rejection. The exact message `'aborted'` is a
 * cross-package contract: every async primitive here (sleep/retry/timeout/
 * clientRetry) and every abort-aware chain-kit sign path rejects with it, and
 * consumers/tests match on the message. Mint it in one place only — do NOT
 * reach for `signal.throwIfAborted()` (a DOMException with different text).
 */
export const abortError = () => new Error('aborted');

/** Throw the canonical abort error if `signal` is already aborted. */
export const assertNotAborted = (signal?: AbortSignal): void => {
  if (signal?.aborted) {
    throw abortError();
  }
};
