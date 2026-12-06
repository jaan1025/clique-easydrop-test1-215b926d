import { describe, expect, it } from 'vitest'

import {
  camelCase,
  capitalize,
  countLabel,
  pluralize,
  snakeCase,
  words,
} from './string'

describe('capitalize', () => {
  it('uppercases the first character', () => {
    expect(capitalize('hello')).toBe('Hello')
    expect(capitalize('h')).toBe('H')
  })

  it('leaves the rest unchanged', () => {
    expect(capitalize('hELLO')).toBe('HELLO')
    expect(capitalize('camelCase')).toBe('CamelCase')
  })

  it('returns the input unchanged when empty', () => {
    expect(capitalize('')).toBe('')
  })
})

// Golden vectors captured from es-toolkit@1.45.1 (the dependency these ports
// replaced). If es-toolkit's algorithm is ever re-vendored, these must still hold.
describe('words', () => {
  it('splits on separators, case boundaries, acronyms, and digits', () => {
    expect(words('chain_id')).toEqual(['chain', 'id'])
    expect(words('HTTPStatus')).toEqual(['HTTP', 'Status'])
    expect(words('chain_id_2')).toEqual(['chain', 'id', '2'])
  })

  it('returns [] for empty / separator-only input', () => {
    expect(words('')).toEqual([])
    expect(words('   ')).toEqual([])
  })
})

describe('camelCase', () => {
  it('camelCases plain snake_case keys', () => {
    expect(camelCase('chain_id')).toBe('chainId')
    expect(camelCase('tx_hash')).toBe('txHash')
    expect(camelCase('address_handler')).toBe('addressHandler')
    expect(camelCase('claimed_users_count')).toBe('claimedUsersCount')
  })

  it('collapses acronyms (uppercase runs)', () => {
    expect(camelCase('someURL')).toBe('someUrl')
    expect(camelCase('HTTPStatus')).toBe('httpStatus')
    expect(camelCase('chainID')).toBe('chainId')
  })

  it('drops leading / duplicate separators', () => {
    expect(camelCase('_id')).toBe('id')
    expect(camelCase('__typename')).toBe('typename')
    expect(camelCase('chain__id')).toBe('chainId')
  })

  it('joins a _<digit> boundary', () => {
    expect(camelCase('chain_id_2')).toBe('chainId2')
    expect(camelCase('id_2')).toBe('id2')
  })

  it('normalizes existing caps and kebab-case', () => {
    expect(camelCase('USER_NAME')).toBe('userName')
    expect(camelCase('Chain_Id')).toBe('chainId')
    expect(camelCase('kebab-case-thing')).toBe('kebabCaseThing')
  })

  it('returns "" for empty / separator-only input', () => {
    expect(camelCase('')).toBe('')
    expect(camelCase('  ')).toBe('')
  })
})

describe('snakeCase', () => {
  it('snake_cases camelCase and acronyms', () => {
    expect(snakeCase('chainId')).toBe('chain_id')
    expect(snakeCase('addressHandler')).toBe('address_handler')
    expect(snakeCase('fooBar')).toBe('foo_bar')
    expect(snakeCase('someURL')).toBe('some_url')
    expect(snakeCase('HTTPStatus')).toBe('http_status')
  })

  it('round-trips with camelCase on plain snake input', () => {
    expect(snakeCase(camelCase('claimed_users_count'))).toBe(
      'claimed_users_count',
    )
  })
})

// Characterization tests: capture the current behavior of the English
// pluralization helpers. Only count === 1 is treated as singular.
describe('pluralize', () => {
  it('count 1 → singular', () => {
    expect(pluralize(1, 'item')).toBe('item')
  })

  it('count 0 → plural (default "s" suffix)', () => {
    expect(pluralize(0, 'item')).toBe('items')
  })

  it('count 2 → plural', () => {
    expect(pluralize(2, 'item')).toBe('items')
  })

  it('uses explicit plural form when provided', () => {
    expect(pluralize(3, 'entry', 'entries')).toBe('entries')
  })

  it('explicit plural is ignored at count 1', () => {
    expect(pluralize(1, 'entry', 'entries')).toBe('entry')
  })

  it('negative count → plural (only exactly 1 is singular)', () => {
    expect(pluralize(-1, 'item')).toBe('items')
  })

  it('count 1.0 is === 1 → singular', () => {
    expect(pluralize(1.0, 'item')).toBe('item')
  })

  it('non-integer count → plural', () => {
    expect(pluralize(1.5, 'item')).toBe('items')
  })

  it('NaN count → plural (NaN !== 1)', () => {
    expect(pluralize(Number.NaN, 'item')).toBe('items')
  })

  it('empty singular with count 0 → bare "s"', () => {
    expect(pluralize(0, '')).toBe('s')
  })
})

describe('countLabel', () => {
  it('count 1 → "1 item"', () => {
    expect(countLabel(1, 'item')).toBe('1 item')
  })

  it('count 0 → "0 items"', () => {
    expect(countLabel(0, 'item')).toBe('0 items')
  })

  it('count 2 → "2 items"', () => {
    expect(countLabel(2, 'item')).toBe('2 items')
  })

  it('thousands get locale grouping separators', () => {
    // en-US default locale in the test runner → comma grouping.
    expect(countLabel(1234567, 'item')).toBe('1,234,567 items')
  })

  it('explicit plural form is used', () => {
    expect(countLabel(2, 'entry', 'entries')).toBe('2 entries')
  })

  it('explicit plural ignored at count 1', () => {
    expect(countLabel(1, 'entry', 'entries')).toBe('1 entry')
  })

  it('negative count formats sign and pluralizes', () => {
    expect(countLabel(-5, 'item')).toBe('-5 items')
  })
})
