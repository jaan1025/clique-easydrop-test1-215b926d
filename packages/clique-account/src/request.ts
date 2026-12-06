import { apiBaseUrl, clqAppId } from '@airdrop/shared/env';
import { createClient, createRequester } from '@airdrop/shared/client';
import { EVENTS } from '@airdrop/shared/constants';
import { emitGlobalEvent } from '@airdrop/shared/event';
import { extractResponseMessage } from '@airdrop/shared/errors';

// Declare the event this module emits on the typed shared bus (identical
// declarations from other packages merge; see `@airdrop/shared/src/event/map.ts`).
declare module '@airdrop/shared/event' {
  interface GlobalEventMap {
    unauthorized: [];
  }
}

const getClqJWT = () => {
  if (typeof window === 'undefined') return undefined;
  try {
    // Storage key owned by the shared persist-map (`usePersistMap` in
    // `@airdrop/shared/state`, identifier 'jwt') — must track its key scheme.
    const jwtMapJson = window.localStorage.getItem('clique:shared:map:jwt');
    if (!jwtMapJson) return undefined;
    const jwtMap = JSON.parse(jwtMapJson) as Record<string, string>;
    const first = Object.values(jwtMap)[0];
    return typeof first === 'string' ? first : undefined;
  } catch {
    return undefined;
  }
};

// The ported `createClient` is policy-free; the Clique policy the old shared
// client applied (clq-app-id header, clq-jwt injection, 401→Unauthorized
// event, geo/vpn/429 message catalog, timeout/connection copy) is injected
// here, verbatim from the old `@airdrop/shared` request util.
const mapResponseError = (error: unknown): Promise<never> => {
  const err = (error ?? {}) as {
    code?: string;
    response?: {
      status: number;
      data: unknown;
      headers?: Record<string, unknown>;
    };
  };

  if (err.response) {
    const { status, headers, data } = err.response;
    const reason = headers?.['reason'] || headers?.['Reason'];

    if (status === 401) {
      emitGlobalEvent(EVENTS.Unauthorized);
    }

    const message =
      status === 401
        ? 'Unauthorized'
        : status === 403 && reason === 'geo'
          ? 'Access from your current location is not permitted.'
          : status === 403 && reason === 'vpn'
            ? 'Please disable your VPN to proceed.'
            : status === 429
              ? 'Too many requests. Please try again later.'
              : (extractResponseMessage(data) ?? 'Unknown Error');

    return Promise.reject(new Error(message, { cause: error }));
  }

  if (err.code === 'ECONNABORTED') {
    return Promise.reject(
      new Error('Request timed out. Please try again.', { cause: error }),
    );
  }

  return Promise.reject(
    new Error('Connection failed. Check your internet and try again.', {
      cause: error,
    }),
  );
};

const instance = createClient({
  baseURL: apiBaseUrl,
  headers: clqAppId ? { 'clq-app-id': clqAppId } : undefined,
  onRequest: config => {
    const token = getClqJWT();
    if (token) {
      config.headers.set('clq-jwt', token);
    }
    return config;
  },
  onResponseError: mapResponseError,
});

const requester = createRequester(instance);

export const { get, post, put, patch, del } = requester;
