import { afterEach, describe, expect, it, vi } from 'vitest'

import { getDocument, getWindow, isBrowser, isDocumentVisible } from './env'

// Characterization tests for the SSR-guard primitives. These are pure reads of
// the global `window` / `document`; under vitest's default (jsdom-less node)
// environment both globals are undefined, so we exercise the "server" branches
// and stub the globals to exercise the "browser" branches.

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('isBrowser', () => {
  it('is false when window is undefined (SSR/node)', () => {
    expect(isBrowser()).toBe(false)
  })

  it('is true when window is defined', () => {
    vi.stubGlobal('window', {})
    expect(isBrowser()).toBe(true)
  })
})

describe('getWindow', () => {
  it('returns undefined when window is undefined', () => {
    expect(getWindow()).toBeUndefined()
  })

  it('returns the window object when defined', () => {
    const fakeWindow = { marker: 'w' }
    vi.stubGlobal('window', fakeWindow)
    expect(getWindow()).toBe(fakeWindow)
  })
})

describe('getDocument', () => {
  it('returns undefined when document is undefined', () => {
    expect(getDocument()).toBeUndefined()
  })

  it('returns the document object when defined', () => {
    const fakeDoc = { marker: 'd' }
    vi.stubGlobal('document', fakeDoc)
    expect(getDocument()).toBe(fakeDoc)
  })
})

describe('isDocumentVisible', () => {
  it('is true when document is undefined (server assumed visible)', () => {
    expect(isDocumentVisible()).toBe(true)
  })

  it('is true when document.visibilityState is "visible"', () => {
    vi.stubGlobal('document', { visibilityState: 'visible' })
    expect(isDocumentVisible()).toBe(true)
  })

  it('is false when document.visibilityState is "hidden"', () => {
    vi.stubGlobal('document', { visibilityState: 'hidden' })
    expect(isDocumentVisible()).toBe(false)
  })
})
