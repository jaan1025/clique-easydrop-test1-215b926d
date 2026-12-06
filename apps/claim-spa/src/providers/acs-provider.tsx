import { useMemo, type ReactNode } from 'react';
import { AcsProvider as AcsProviderUpstream } from '@airdrop/acs-client/react';
import { createAcsConfig } from '@airdrop/acs-client/transport';
import { EVENTS } from '@airdrop/shared/constants';
import { acsApiBaseUrl } from '@airdrop/shared/env';
import { emitGlobalEvent } from '@airdrop/shared/event';

/** Provides the shared ACS connection; resource scope is passed per operation. */
export const AcsProvider = (props: { children: ReactNode }) => {
  const { children } = props;

  const config = useMemo(
    () =>
      createAcsConfig({
        baseUrl: acsApiBaseUrl,
        onPublicUnauthorized: () => emitGlobalEvent(EVENTS.Unauthorized),
      }),
    [],
  );

  return <AcsProviderUpstream config={config}>{children}</AcsProviderUpstream>;
};
