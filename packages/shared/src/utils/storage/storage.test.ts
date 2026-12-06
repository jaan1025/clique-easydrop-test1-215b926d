import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createLocalStorageCache } from './cache'
import { createVersionedStorageEntry } from './versioned-entry'

// Minimal localStorage + window stub so these pure-storage helpers run under the
// node test environment (no jsdom in the repo).
const makeStore = () => {
  const data = new Map<string, string>()
  return {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => {
      data.set(k, v)
    },
    removeItem: (k: string) => {
      data.delete(k)
    },
    _data: data,
  }
}

let store: ReturnType<typeof makeStore>

beforeEach(() => {
  store = makeStore()
  vi.stubGlobal('window', { localStorage: store })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('createVersionedStorageEntry', () => {
  it('round-trips a typed value through an envelope', () => {
    const entry = createVersionedStorageEntry<{ n: number }>('k')
    entry.write({ n: 7 })
    expect(entry.read()).toEqual({ n: 7 })
    // stored as an envelope, not the bare value
    const raw = JSON.parse(store.getItem('k')!)
    expect(raw).toMatchObject({ v: 0, value: { n: 7 } })
    expect(typeof raw.ts).toBe('number')
  })

  it('returns null + evicts on version mismatch', () => {
    createVersionedStorageEntry<number>('k', { version: 1 }).write(5)
    const v2 = createVersionedStorageEntry<number>('k', { version: 2 })
    expect(v2.read()).toBeNull()
    expect(store.getItem('k')).toBeNull()
  })

  it('returns null + evicts once TTL has elapsed', () => {
    const entry = createVersionedStorageEntry<number>('k', { ttlMs: 1000 })
    const now = vi.spyOn(Date, 'now')
    now.mockReturnValue(0)
    entry.write(5)
    now.mockReturnValue(2000)
    expect(entry.read()).toBeNull()
    expect(store.getItem('k')).toBeNull()
    now.mockRestore()
  })

  it('peek does NOT evict an expired entry', () => {
    const entry = createVersionedStorageEntry<number>('k', { ttlMs: 1000 })
    const now = vi.spyOn(Date, 'now')
    now.mockReturnValue(0)
    entry.write(5)
    now.mockReturnValue(2000)
    expect(entry.peek()).toBeNull()
    // still on disk
    expect(store.getItem('k')).not.toBeNull()
    now.mockRestore()
  })

  it('returns null + evicts corrupt JSON', () => {
    store.setItem('k', '{not json')
    const entry = createVersionedStorageEntry<number>('k')
    expect(entry.read()).toBeNull()
    expect(store.getItem('k')).toBeNull()
  })

  it('clear removes the key', () => {
    const entry = createVersionedStorageEntry<number>('k')
    entry.write(5)
    entry.clear()
    expect(entry.read()).toBeNull()
  })

  it('serializes bigint values via safeJSONStringify', () => {
    const entry = createVersionedStorageEntry<{ big: bigint }>('k')
    expect(() => entry.write({ big: 10n })).not.toThrow()
    // bigint is serialized to a string in the envelope
    expect(JSON.parse(store.getItem('k')!).value.big).toBe('10')
  })

  it('is SSR-safe: null reads / no-op writes when no window', () => {
    vi.unstubAllGlobals()
    const entry = createVersionedStorageEntry<number>('k')
    expect(entry.read()).toBeNull()
    expect(() => entry.write(5)).not.toThrow()
    expect(() => entry.clear()).not.toThrow()
  })
})

describe('createLocalStorageCache', () => {
  it('scopes keys by prefix and round-trips', () => {
    const cache = createLocalStorageCache<number>('pfx:')
    cache.set('a', 1)
    expect(cache.get('a')).toBe(1)
    expect(store._data.has('pfx:a')).toBe(true)
  })

  it('clears a single key', () => {
    const cache = createLocalStorageCache<number>('pfx:')
    cache.set('a', 1)
    cache.clear('a')
    expect(cache.get('a')).toBeNull()
  })
})
