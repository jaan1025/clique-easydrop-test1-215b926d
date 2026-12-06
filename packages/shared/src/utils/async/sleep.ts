import { abortError } from './abort';

export interface SleepOptions {
  signal?: AbortSignal;
}

/**
 * Pauses execution for the specified duration.
 * @param ms - Time to sleep in milliseconds
 * @param options - Optional configuration
 */
export const sleep = (ms: number, options?: SleepOptions): Promise<void> => {
  const { signal } = options || {};

  if (signal?.aborted) {
    return Promise.reject(abortError());
  }

  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timeoutId);
      reject(abortError());
    };
    const timeoutId = setTimeout(() => {
      // Detach on normal completion — pollers re-sleep against the SAME
      // long-lived signal every iteration, and `{ once: true }` only
      // self-removes when abort actually fires.
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    signal?.addEventListener('abort', onAbort, { once: true });
  });
};
