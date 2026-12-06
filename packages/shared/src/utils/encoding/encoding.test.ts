import { describe, expect, it } from 'vitest'

import {
  base64ToBytes,
  base64ToUrlSafe,
  bytesToBase64,
  bytesToHex,
  bytesToString,
  bytesToUrlSafeBase64,
  hexToBase64,
  hexToBytes,
  hexToUrlSafeBase64,
  stringToBase64,
  stringToBytes,
  stringToUrlSafeBase64,
  type Hex,
} from './index'

// Golden lock: these byte ⇄ hex/base64/utf8 conversions feed keccak/sha256
// signing + claim payloads on both chains. Their outputs are byte-contracts and
// must stay identical forever. Vectors capture the CURRENT output before any
// refactor moves these leaves under the new `encoding/index.ts` barrel.

const bytes = (...nums: number[]) => Uint8Array.from(nums)

describe('encoding (golden byte contracts)', () => {
  it('stringToBytes — UTF-8 encodes (incl. multibyte)', () => {
    expect([...stringToBytes('')]).toEqual([])
    expect([...stringToBytes('abc')]).toEqual([0x61, 0x62, 0x63])
    // "é" → 0xC3 0xA9 ; "中" → 0xE4 0xB8 0xAD
    expect([...stringToBytes('é')]).toEqual([0xc3, 0xa9])
    expect([...stringToBytes('中')]).toEqual([0xe4, 0xb8, 0xad])
  })

  it('bytesToHex — 0x-prefixed, zero-padded per byte', () => {
    expect(bytesToHex(bytes())).toBe('0x')
    expect(bytesToHex(bytes(0x00, 0x0f, 0xff))).toBe('0x000fff')
    expect(bytesToHex(bytes(1, 2, 3))).toBe('0x010203')
  })

  it('hexToBytes — decodes with/without 0x prefix; throws on odd length', () => {
    expect([...hexToBytes('0x010203' as Hex)]).toEqual([1, 2, 3])
    expect([...hexToBytes('ff00' as Hex)]).toEqual([0xff, 0x00])
    expect([...hexToBytes('0x' as Hex)]).toEqual([])
    expect(() => hexToBytes('0x1' as Hex)).toThrow('Invalid hex string')
  })

  it('hexToBytes ∘ bytesToHex round-trips', () => {
    const original = bytes(0xde, 0xad, 0xbe, 0xef, 0x00, 0x01)
    expect([...hexToBytes(bytesToHex(original))]).toEqual([...original])
  })

  it('bytesToBase64 — standard base64 with padding', () => {
    expect(bytesToBase64(bytes())).toBe('')
    expect(bytesToBase64(stringToBytes('abc'))).toBe('YWJj')
    expect(bytesToBase64(stringToBytes('hello world'))).toBe('aGVsbG8gd29ybGQ=')
    expect(bytesToBase64(bytes(0xff, 0xef, 0xbf))).toBe('/++/')
  })

  it('base64ToBytes ∘ bytesToBase64 round-trips (incl. url-safe input)', () => {
    const data = bytes(0xff, 0xef, 0xbf, 0x00, 0x10)
    expect([...base64ToBytes(bytesToBase64(data))]).toEqual([...data])
    // url-safe variant decodes the same bytes
    const urlSafe = bytesToUrlSafeBase64(data)
    expect([...base64ToBytes(urlSafe)]).toEqual([...data])
  })

  it('base64ToUrlSafe — +/→-_ and strips padding', () => {
    expect(base64ToUrlSafe('/++/')).toBe('_--_')
    expect(base64ToUrlSafe('aGVsbG8gd29ybGQ=')).toBe('aGVsbG8gd29ybGQ')
    expect(base64ToUrlSafe('YWJj')).toBe('YWJj')
  })

  it('bytesToUrlSafeBase64 — base64 then url-safe', () => {
    expect(bytesToUrlSafeBase64(bytes(0xff, 0xef, 0xbf))).toBe('_--_')
    expect(bytesToUrlSafeBase64(stringToBytes('hello world'))).toBe(
      'aGVsbG8gd29ybGQ',
    )
  })

  it('bytesToString — UTF-8 decodes (incl. multibyte)', () => {
    expect(bytesToString(bytes(0x61, 0x62, 0x63))).toBe('abc')
    expect(bytesToString(bytes(0xe4, 0xb8, 0xad))).toBe('中')
  })

  it('stringToBase64 / stringToUrlSafeBase64', () => {
    expect(stringToBase64('hello world')).toBe('aGVsbG8gd29ybGQ=')
    expect(stringToUrlSafeBase64('hello world')).toBe('aGVsbG8gd29ybGQ')
  })

  it('hexToBase64 / hexToUrlSafeBase64', () => {
    // 0x68656c6c6f = "hello"
    expect(hexToBase64('0x68656c6c6f' as Hex)).toBe('aGVsbG8=')
    expect(hexToUrlSafeBase64('0x68656c6c6f' as Hex)).toBe('aGVsbG8')
    expect(hexToBase64('0xffefbf' as Hex)).toBe('/++/')
    expect(hexToUrlSafeBase64('0xffefbf' as Hex)).toBe('_--_')
  })
})
