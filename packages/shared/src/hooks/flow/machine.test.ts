import { describe, expect, it } from 'vitest'

import {
  createReentrancyGuard,
  flowReducer,
  initialFlowState,
  isComplete,
  isRunning,
} from './machine'

type Step = 'a' | 'b' | 'c'

describe('flowReducer', () => {
  it('advance sets currentStep and clears error', () => {
    const start = { ...initialFlowState<Step>(), error: { step: 'a' as Step, message: 'x' } }
    const next = flowReducer(start, { kind: 'advance', step: 'b' })
    expect(next.currentStep).toBe('b')
    expect(next.error).toBeNull()
  })

  it('complete appends idempotently', () => {
    let s = initialFlowState<Step>()
    s = flowReducer(s, { kind: 'complete', step: 'a' })
    s = flowReducer(s, { kind: 'complete', step: 'a' })
    s = flowReducer(s, { kind: 'complete', step: 'b' })
    expect(s.completedSteps).toEqual(['a', 'b'])
  })

  it('fail records a FlowError against a step', () => {
    const s = flowReducer(initialFlowState<Step>(), {
      kind: 'fail',
      step: 'c',
      message: 'boom',
    })
    expect(s.error).toEqual({ step: 'c', message: 'boom' })
  })

  it('reset returns initial state', () => {
    let s = flowReducer(initialFlowState<Step>(), { kind: 'advance', step: 'a' })
    s = flowReducer(s, { kind: 'reset' })
    expect(s).toEqual(initialFlowState<Step>())
  })
})

describe('isRunning / isComplete', () => {
  it('isRunning is true with an active step and no error', () => {
    const s = flowReducer(initialFlowState<Step>(), { kind: 'advance', step: 'a' })
    expect(isRunning(s)).toBe(true)
  })

  it('isRunning is false when an error is present', () => {
    let s = flowReducer(initialFlowState<Step>(), { kind: 'advance', step: 'a' })
    s = flowReducer(s, { kind: 'fail', step: 'a', message: 'e' })
    expect(isRunning(s)).toBe(false)
  })

  it('isComplete checks count and no-error', () => {
    let s = initialFlowState<Step>()
    s = flowReducer(s, { kind: 'complete', step: 'a' })
    s = flowReducer(s, { kind: 'complete', step: 'b' })
    expect(isComplete(s, 2)).toBe(true)
    expect(isComplete(s, 3)).toBe(false)
  })
})

describe('createReentrancyGuard', () => {
  it('returns undefined for a concurrent call while in flight', async () => {
    const guard = createReentrancyGuard()
    let release: () => void = () => {}
    const blocker = new Promise<void>(r => {
      release = r
    })
    const first = guard.run(async () => {
      await blocker
      return 'first'
    })
    const second = await guard.run(async () => 'second')
    expect(second).toBeUndefined()
    release()
    expect(await first).toBe('first')
  })

  it('allows a new call after the previous settles', async () => {
    const guard = createReentrancyGuard()
    expect(await guard.run(async () => 1)).toBe(1)
    expect(await guard.run(async () => 2)).toBe(2)
  })
})
