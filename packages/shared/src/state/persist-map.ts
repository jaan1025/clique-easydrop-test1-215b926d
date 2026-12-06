import { useAtomValue, useStore } from 'jotai';
import { atomFamily } from 'jotai-family';
import { atomWithStorage, RESET } from 'jotai/utils';
import { useCallback, useMemo } from 'react';

// Hook providing a localStorage-persisted `Record<string,string>` map keyed by
// an identifier, with optional key-lowercasing; backed by a Jotai `atomFamily`
// of `atomWithStorage`. The atom-family is module-PRIVATE — only the hook is
// public (L5/§2.9).

export interface PersistMapOptions {
  /** Scopes the storage atom (storage key `clique:shared:map:${identifier}`). */
  identifier: string;
  /** Lowercase keys on read/write (for case-insensitive address maps). */
  lowercaseKeys?: boolean;
}

export interface PersistMap {
  /** The current map snapshot. */
  map: Record<string, string>;
  /** Referentially-stable getter (applies lowercasing when enabled). */
  getItem(key: string): string | undefined;
  /** Upsert (applies lowercasing; warns on empty key). */
  setItem(key: string, value: string): void;
  /** Delete a key. */
  removeItem(key: string): void;
  /** Reset the atom via `RESET`. */
  clear(): void;
}

// Private — the atom-family never leaves the package.
const persistMapFamily = atomFamily((identifier: string) =>
  atomWithStorage<Record<string, string>>(
    `clique:shared:map:${identifier}`,
    {},
    undefined,
    { getOnInit: true },
  ),
);

/** The one place key normalization happens. */
const normalizeKey = (key: string, lowercase: boolean): string =>
  lowercase ? key.toLowerCase() : key;

/** Resolve a request's map without depending on the currently rendered identifier. */
export const usePersistMapAccess = () => {
  const store = useStore();
  return useCallback(
    (options: PersistMapOptions): Omit<PersistMap, 'map'> => {
      const { identifier, lowercaseKeys = false } = options;
      const atomInstance = persistMapFamily(identifier);
      const normalize = (key: string) => normalizeKey(key, lowercaseKeys);
      return {
        getItem: key => {
          if (!key) {
            console.warn(
              '[usePersistMap.getItem] No key provided, identifier:',
              identifier,
            );
            return;
          }
          return store.get(atomInstance)[normalize(key)];
        },
        setItem: (key, value) => {
          if (!key) {
            console.warn(
              '[usePersistMap.setItem] No key provided, identifier:',
              identifier,
            );
            return;
          }
          store.set(atomInstance, prev => ({
            ...prev,
            [normalize(key)]: value,
          }));
        },
        removeItem: key => {
          if (!key) {
            console.warn(
              '[usePersistMap.removeItem] No key provided, identifier:',
              identifier,
            );
            return;
          }
          store.set(atomInstance, prev => {
            const { [normalize(key)]: _, ...rest } = prev;
            return rest;
          });
        },
        clear: () => {
          store.set(atomInstance, RESET);
        },
      };
    },
    [store],
  );
};

export const usePersistMap = (
  options: PersistMapOptions | string,
): PersistMap => {
  const resolved =
    typeof options === 'string' ? { identifier: options } : options;
  const map = useAtomValue(persistMapFamily(resolved.identifier));
  const access = usePersistMapAccess();
  const { identifier, lowercaseKeys = false } = resolved;
  const methods = useMemo(
    () => access({ identifier, lowercaseKeys }),
    [access, identifier, lowercaseKeys],
  );
  return { map, ...methods };
};
