import { beforeEach, expect, it, vi } from 'vitest';
import { createStore } from 'jotai/vanilla';
import { usePersistMap, usePersistMapAccess } from './persist-map';
let store: ReturnType<typeof createStore>;
vi.mock('jotai', async original => ({
  ...(await original<typeof import('jotai')>()),
  useStore: () => store,
  useAtomValue: (atom: Parameters<typeof store.get>[0]) => store.get(atom),
}));
vi.mock('react', async original => ({
  ...(await original<typeof import('react')>()),
  useCallback: (fn: unknown) => fn,
  useMemo: (fn: () => unknown) => fn(),
}));
beforeEach(() => {
  store = createStore();
});
it('retains the original map in callbacks after selecting another namespace', () => {
  const first = usePersistMap({ identifier: 'a', lowercaseKeys: true });
  first.setItem('WALLET', 'sig-a');
  const second = usePersistMap({ identifier: 'b', lowercaseKeys: true });
  second.setItem('WALLET', 'sig-b');
  expect(first.getItem('WALLET')).toBe('sig-a');
  expect(second.getItem('wallet')).toBe('sig-b');
  first.removeItem('WALLET');
  expect(second.getItem('wallet')).toBe('sig-b');
});
it('request access and the reactive hook read and write the same atoms', () => {
  const access = usePersistMapAccess();
  access({ identifier: 'request' }).setItem('MemberA', 'signature');
  const reactive = usePersistMap('request');
  expect(reactive.map).toEqual({ MemberA: 'signature' });
  expect(reactive.getItem('membera')).toBeUndefined();
  reactive.clear();
  expect(access({ identifier: 'request' }).getItem('MemberA')).toBeUndefined();
});
it('isolates different Jotai provider stores', () => {
  const first = usePersistMapAccess()({ identifier: 'same' });
  first.setItem('wallet', 'first');
  store = createStore();
  const second = usePersistMapAccess()({ identifier: 'same' });
  expect(second.getItem('wallet')).toBeUndefined();
});

it('reads and updates a map stored under the existing localStorage key', () => {
  const key = 'clique:shared:map:legacy';
  const values = new Map([[key, JSON.stringify({ wallet: 'existing' })]]);
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (name: string) => values.get(name) ?? null,
      setItem: (name: string, value: string) => values.set(name, value),
      removeItem: (name: string) => values.delete(name),
    },
  });
  try {
    const map = usePersistMap({ identifier: 'legacy', lowercaseKeys: true });
    expect(map.getItem('WALLET')).toBe('existing');

    map.setItem('SECOND', 'new');
    expect(JSON.parse(values.get(key)!)).toEqual({
      wallet: 'existing',
      second: 'new',
    });

    map.clear();
    expect(values.has(key)).toBe(false);
  } finally {
    vi.unstubAllGlobals();
  }
});
