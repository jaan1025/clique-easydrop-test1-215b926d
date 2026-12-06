import React from 'react';
import { useJWT } from '@airdrop/clique-account';
import { usePersistFn } from '@airdrop/shared/hooks';
import { useGlobalEvent } from '@airdrop/shared/event';
import { EVENTS } from '@airdrop/shared/constants';

export interface GlobalProps {
  children: React.ReactNode;
}

export const Global = (props: GlobalProps) => {
  const { children } = props;

  return (
    <>
      <GlobalEventsListener />

      {children}
    </>
  );
};

const GlobalEventsListener = () => {
  const { clearJWT } = useJWT();
  // const { disconnect } = useDisconnect();

  const unauthorizedHandler = usePersistFn(() => {
    clearJWT();
    // disconnect();
    setTimeout(() => {
      window.location.reload();
    }, 2000);
  });
  useGlobalEvent(EVENTS.Unauthorized, unauthorizedHandler);

  return null;
};
