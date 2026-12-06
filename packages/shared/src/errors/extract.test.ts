import { describe, expect, it } from 'vitest'

import { extractErrorMessage, extractResponseMessage } from './extract'

describe('extractResponseMessage', () => {
  it('returns a string body verbatim', () => {
    expect(extractResponseMessage('boom')).toBe('boom')
  })

  it('pulls message / error / reason / cause keys (in order)', () => {
    expect(extractResponseMessage({ message: 'm' })).toBe('m')
    expect(extractResponseMessage({ error: 'e' })).toBe('e')
    expect(extractResponseMessage({ reason: 'r' })).toBe('r')
    expect(extractResponseMessage({ cause: 'c' })).toBe('c')
  })

  it('returns null when nothing matches', () => {
    expect(extractResponseMessage({ foo: 'bar' })).toBeNull()
    expect(extractResponseMessage(null)).toBeNull()
    expect(extractResponseMessage(123)).toBeNull()
  })
})

describe('extractErrorMessage', () => {
  it('prefers viem/wagmi shortMessage', () => {
    expect(
      extractErrorMessage({ shortMessage: 'reverted', message: 'long' }),
    ).toBe('reverted')
  })

  it('maps axios timeout', () => {
    expect(
      extractErrorMessage({ isAxiosError: true, code: 'ECONNABORTED' }),
    ).toBe('Request timed out. Please try again.')
  })

  it('extracts from axios response data, else connection fallback', () => {
    expect(
      extractErrorMessage({
        isAxiosError: true,
        response: { status: 500, data: { message: 'server boom' } },
      }),
    ).toBe('server boom')
    expect(extractErrorMessage({ isAxiosError: true })).toBe(
      'Connection failed. Check your internet and try again.',
    )
  })

  it('falls back through data.message, message, raw string, then generic', () => {
    expect(extractErrorMessage({ data: { message: 'dm' } })).toBe('dm')
    expect(extractErrorMessage({ message: 'plain' })).toBe('plain')
    expect(extractErrorMessage('str')).toBe('str')
    expect(extractErrorMessage(undefined)).toBe('An unexpected error occurred.')
    expect(extractErrorMessage({})).toBe('An unexpected error occurred.')
  })

  it('surfaces a tagged AcsError (plain object, not an Error instance)', () => {
    // Regression: `instanceof Error` is false for AcsError → message was lost.
    const acsError = {
      kind: 'AcsError',
      status: 400,
      statusText: 'Bad Request',
      body: { error: 'builder error', code: 0 },
      url: '/admin/trigger_claim',
      message: 'builder error',
      code: 0,
    }
    expect(extractErrorMessage(acsError)).toBe('builder error')
  })

  it('returns the supplied fallback when nothing message-like is found', () => {
    expect(extractErrorMessage(undefined, 'custom')).toBe('custom')
    expect(extractErrorMessage({}, 'custom')).toBe('custom')
    expect(extractErrorMessage(null, 'custom')).toBe('custom')
  })

  it('prefers a real message over the supplied fallback', () => {
    expect(extractErrorMessage({ message: 'real' }, 'custom')).toBe('real')
  })

  it('keeps known-condition copy ahead of the supplied fallback', () => {
    expect(
      extractErrorMessage(
        { isAxiosError: true, code: 'ECONNABORTED' },
        'custom',
      ),
    ).toBe('Request timed out. Please try again.')
  })
})
