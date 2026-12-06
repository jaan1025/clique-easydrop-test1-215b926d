import { describe, expect, it } from 'vitest';
import {
  AcsErrorCode,
  createAcsError,
  extractCode,
  extractMessage,
  isAcsError,
} from './error';

describe('createAcsError / isAcsError', () => {
  it('builds a branded tagged object (not a class)', () => {
    const err = createAcsError({
      status: 400,
      statusText: 'Bad Request',
      body: { error: 'nope', code: 40011 },
      url: '/x',
      message: 'nope',
      code: 40011,
    });
    expect(err.kind).toBe('AcsError');
    expect(err.status).toBe(400);
    expect(err.code).toBe(40011);
    // tagged object, not an Error instance
    expect(err instanceof Error).toBe(false);
  });

  it('isAcsError narrows only the tagged shape', () => {
    const err = createAcsError({
      status: 0,
      statusText: '',
      body: undefined,
      url: '',
      message: 'm',
    });
    expect(isAcsError(err)).toBe(true);
    expect(isAcsError(new Error('x'))).toBe(false);
    expect(isAcsError({ kind: 'other' })).toBe(false);
    expect(isAcsError(null)).toBe(false);
    expect(isAcsError(undefined)).toBe(false);
  });

  it('code defaults to undefined when omitted', () => {
    const err = createAcsError({
      status: 500,
      statusText: 'ISE',
      body: undefined,
      url: '',
      message: 'm',
    });
    expect(err.code).toBeUndefined();
  });
});

describe('extractCode', () => {
  it('reads a finite numeric code', () => {
    expect(extractCode({ error: 'x', code: 40003 })).toBe(40003);
    expect(extractCode({ code: AcsErrorCode.Unknown })).toBe(0);
  });
  it('returns undefined for non-numeric / missing', () => {
    expect(extractCode({ code: 'nope' })).toBeUndefined();
    expect(extractCode({})).toBeUndefined();
    expect(extractCode('string body')).toBeUndefined();
    expect(extractCode(null)).toBeUndefined();
  });
});

describe('extractMessage', () => {
  it('prefers a string body', () => {
    expect(extractMessage('boom', 'fallback')).toBe('boom');
  });
  it('reads message/error/reason keys in order', () => {
    expect(extractMessage({ message: 'm' }, 'f')).toBe('m');
    expect(extractMessage({ error: 'e' }, 'f')).toBe('e');
    expect(extractMessage({ reason: 'r' }, 'f')).toBe('r');
  });
  it('falls back when nothing usable', () => {
    expect(extractMessage({}, 'fallback')).toBe('fallback');
    expect(extractMessage(undefined, 'fallback')).toBe('fallback');
    expect(extractMessage('', 'fallback')).toBe('fallback');
  });
});
