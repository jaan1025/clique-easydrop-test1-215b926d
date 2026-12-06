import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createFlowStore } from './persistence'

type Step = 'a' | 'b'
type Resume = { projectId: string }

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
  }
}

beforeEach(() => {
  vi.stubGlobal('window', { localStorage: makeStore() })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('createFlowStore', () => {
  it('writes a v1 envelope and reads it back', () => {
    const store = createFlowStore<Step, Resume>({ key: 'flow:proj1' })
    store.write(['a'], { projectId: 'proj1' })
    const entry = store.read()
    expect(entry).toMatchObject({
      v: 1,
      completedSteps: ['a'],
      resume: { projectId: 'proj1' },
    })
    expect(typeof entry?.ts).toBe('number')
  })

  it('drops entries older than the TTL', () => {
    const store = createFlowStore<Step, Resume>({ key: 'flow:proj1', ttlMs: 1000 })
    const now = vi.spyOn(Date, 'now')
    now.mockReturnValue(0)
    store.write(['a'], { projectId: 'proj1' })
    now.mockReturnValue(5000)
    expect(store.read()).toBeNull()
    now.mockRestore()
  })

  it('clear removes the entry', () => {
    const store = createFlowStore<Step, Resume>({ key: 'flow:proj1' })
    store.write(['a', 'b'], { projectId: 'proj1' })
    store.clear()
    expect(store.read()).toBeNull()
  })
})
