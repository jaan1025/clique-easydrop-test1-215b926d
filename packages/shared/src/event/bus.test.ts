import { describe, expect, it, vi } from 'vitest'

import {
  addGlobalAsyncEventListener,
  addGlobalEventListener,
  addGlobalEventOnceListener,
  emitGlobalAsyncEvent,
  emitGlobalEvent,
  removeGlobalEventListener,
} from './bus'

describe('global event bus (sync channel)', () => {
  it('delivers emitted args to listeners', () => {
    const fn = vi.fn()
    addGlobalEventListener('ping', fn)
    emitGlobalEvent('ping', 1, 'two')
    expect(fn).toHaveBeenCalledWith(1, 'two')
    removeGlobalEventListener('ping', fn)
  })

  it('removeGlobalEventListener detaches', () => {
    const fn = vi.fn()
    addGlobalEventListener('ping2', fn)
    removeGlobalEventListener('ping2', fn)
    emitGlobalEvent('ping2')
    expect(fn).not.toHaveBeenCalled()
  })

  it('once listeners fire a single time', () => {
    const fn = vi.fn()
    addGlobalEventOnceListener('once-evt', fn)
    emitGlobalEvent('once-evt')
    emitGlobalEvent('once-evt')
    expect(fn).toHaveBeenCalledOnce()
  })

  it('sync and async channels do not collide on the same name', () => {
    const sync = vi.fn()
    const asyncL = vi.fn(
      (resolve: (v: unknown) => void) => resolve('done'),
    )
    addGlobalEventListener('shared-name', sync)
    addGlobalAsyncEventListener('shared-name', asyncL)
    emitGlobalEvent('shared-name')
    expect(sync).toHaveBeenCalledOnce()
    expect(asyncL).not.toHaveBeenCalled()
  })
})

describe('global event bus (async channel)', () => {
  it('emit returns a promise the listener resolves', async () => {
    addGlobalAsyncEventListener<'task', string>(
      'task',
      (resolve, _reject, arg) => {
        resolve(`got:${arg}`)
      },
    )
    const result = await emitGlobalAsyncEvent<'task', string>('task', 42)
    expect(result).toBe('got:42')
  })

  it('emit rejects when the listener rejects', async () => {
    addGlobalAsyncEventListener('task-fail', (_resolve, reject) => {
      reject(new Error('nope'))
    })
    await expect(emitGlobalAsyncEvent('task-fail')).rejects.toThrow('nope')
  })
})
