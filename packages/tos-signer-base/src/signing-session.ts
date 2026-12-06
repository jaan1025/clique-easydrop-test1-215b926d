import { sha256Hex } from '@airdrop/shared/utils';
import type {
  SignatureCache,
  TermsSigningRequest,
  TermsSigningState,
} from './types';

interface Operation {
  id: number;
  controller: AbortController;
  confirm?: () => void;
}

const idle: TermsSigningState = { phase: 'idle' };

/** One provider owns one session; every continuation belongs to its own operation. */
export const createSigningSession = (cache: SignatureCache) => {
  let state: TermsSigningState = idle;
  let current: Operation | undefined;
  let nextId = 0;
  let mounted = true;
  const listeners = new Set<() => void>();

  const publish = (next: TermsSigningState) => {
    state = next;
    listeners.forEach(listener => listener());
  };

  const ensureSigned = (request: TermsSigningRequest): Promise<string> => {
    if (!mounted) return Promise.reject(new Error('ToS signer is not mounted'));
    if (current) {
      return Promise.reject(
        new Error(
          'Another signing request is in progress. Complete it before trying again.',
        ),
      );
    }
    // Snapshot values before the first await; callers cannot retarget an operation.
    const { scope, content, message } = request.terms;
    const { account, network, sign } = request.signer;
    const { skipDialog } = request;
    const operation: Operation = {
      id: ++nextId,
      controller: new AbortController(),
    };
    current = operation;
    const { signal } = operation.controller;

    return new Promise<string>((resolve, reject) => {
      const finish = () => {
        signal.removeEventListener('abort', onAbort);
        if (current === operation) {
          current = undefined;
          publish(idle);
        }
      };
      const onAbort = () => {
        finish();
        reject(signal.reason);
      };
      signal.addEventListener('abort', onAbort, { once: true });

      const run = async () => {
        if (!account) throw new Error('Address is required');
        if (!message) throw new Error('Message is not set for signing.');
        const digest = await sha256Hex(
          JSON.stringify([scope, account, network, message]),
        );
        const key = `clique:tos-signature:${scope}:${network}:${account}:${digest.slice(2, 10)}`;
        signal.throwIfAborted();
        const cached = cache.getItem(key);
        if (cached !== undefined) return cached;

        if (!skipDialog) {
          await new Promise<void>((accept, cancel) => {
            const abort = () => cancel(signal.reason);
            signal.addEventListener('abort', abort, { once: true });
            operation.confirm = () => {
              operation.confirm = undefined;
              signal.removeEventListener('abort', abort);
              accept();
            };
            publish({ phase: 'prompting', content, requestId: operation.id });
          });
        }
        signal.throwIfAborted();
        publish({ phase: 'signing', content, requestId: operation.id });
        const signature = await sign(message, { signal });
        signal.throwIfAborted();
        cache.setItem(key, signature);
        return signature;
      };

      void run().then(
        signature => {
          finish();
          resolve(signature);
        },
        error => {
          finish();
          reject(error);
        },
      );
    });
  };

  return {
    ensureSigned,
    getSnapshot: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    confirm: (requestId: number) => {
      if (current?.id === requestId) current.confirm?.();
    },
    cancel: (requestId: number) => {
      if (current?.id === requestId)
        current.controller.abort(new Error('User canceled'));
    },
    mount: () => {
      mounted = true;
    },
    unmount: () => {
      mounted = false;
      current?.controller.abort(new Error('ToS signer unmounted'));
    },
  };
};
