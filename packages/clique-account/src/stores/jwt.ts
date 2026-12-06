import { usePersistFn } from '@airdrop/shared/hooks';
import { usePersistMap } from '@airdrop/shared/state';
import { useMemo } from 'react';

type JWTKey = string; // the unique key of the JWT, e.g. wallet address, 'twitter', twitter id

export const useJWT = <T extends JWTKey | undefined>(specificKey?: T) => {
  const jwtMapObj = usePersistMap({ identifier: 'jwt', lowercaseKeys: true });

  const jwt = useMemo(() => {
    if (!specificKey) return;
    return jwtMapObj.getItem(specificKey);
  }, [specificKey, jwtMapObj]);

  const getJWT = usePersistFn((key?: JWTKey) => {
    const _key = key ?? specificKey;
    if (!_key) throw new Error('No key provided');
    return jwtMapObj.getItem(_key);
  });

  const setJWT: T extends JWTKey
    ? (jwt: string) => void
    : (key: JWTKey, jwt: string) => void = usePersistFn(
    specificKey
      ? (((jwt: string) => {
          jwtMapObj.setItem(specificKey as JWTKey, jwt);
        }) as any)
      : (((key: JWTKey, jwt: string) => {
          if (!key) throw new Error('No key provided');
          jwtMapObj.setItem(key, jwt);
        }) as any),
  );

  const removeJWT = usePersistFn((key?: JWTKey) => {
    const _key = key ?? specificKey;
    if (!_key) {
      return false;
    }
    jwtMapObj.removeItem(_key);
  });

  const clearJWT = usePersistFn(() => {
    jwtMapObj.clear();
  });

  return { map: jwtMapObj.map, jwt, getJWT, setJWT, removeJWT, clearJWT };
};
