'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type ReactNode,
} from 'react';
import { createSigningSession } from './signing-session';
import type { ToSDialogProps } from './dialog';
import type { TermsSigningRequest } from './types';

const TermsSigningContext = createContext<{
  ensureSigned: (request: TermsSigningRequest) => Promise<string>;
} | null>(null);

export const TermsSigningProvider = ({
  children,
  Dialog,
}: {
  children: ReactNode;
  Dialog: ComponentType<ToSDialogProps>;
}) => {
  const [session] = useState(() =>
    createSigningSession({
      getItem: key => localStorage.getItem(key) ?? undefined,
      setItem: (key, signature) => localStorage.setItem(key, signature),
    }),
  );
  const state = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
    session.getSnapshot,
  );
  useEffect(() => {
    session.mount();
    return session.unmount;
  }, [session]);

  return (
    <TermsSigningContext.Provider value={session}>
      {children}
      {state.phase !== 'idle' && (
        <Dialog
          key={state.requestId}
          open
          pending={state.phase === 'signing'}
          tosContent={state.content}
          onConfirm={() => session.confirm(state.requestId)}
          onCancel={() => session.cancel(state.requestId)}
        />
      )}
    </TermsSigningContext.Provider>
  );
};

export const useTermsSigning = () => {
  const context = useContext(TermsSigningContext);
  if (!context) throw new Error('TermsSigningProvider is required');
  return context;
};
