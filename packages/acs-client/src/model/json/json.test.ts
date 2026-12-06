import { describe, expect, it } from 'vitest';

import { batchRootPath } from './batch-path';
import { patchOp } from './patch';
import { escapeJsonPointerSegment } from './pointer';

describe('patchOp', () => {
  it('builds add/replace with value', () => {
    expect(patchOp('add', '/a', 1)).toEqual({ op: 'add', path: '/a', value: 1 });
    expect(patchOp('replace', '/a', 2)).toEqual({
      op: 'replace',
      path: '/a',
      value: 2,
    });
  });

  it('builds remove without value', () => {
    expect(patchOp('remove', '/a')).toEqual({ op: 'remove', path: '/a' });
  });
});

describe('escapeJsonPointerSegment (RFC 6901)', () => {
  it('escapes ~ before /', () => {
    expect(escapeJsonPointerSegment('a/b')).toBe('a~1b');
    expect(escapeJsonPointerSegment('a~b')).toBe('a~0b');
    expect(escapeJsonPointerSegment('~/')).toBe('~0~1');
  });
});

describe('batchRootPath', () => {
  it('builds the JSON pointer with escaped deployment + batch segments', () => {
    expect(batchRootPath('dep/1', 'STRabc', 'status')).toBe(
      '/deployments/dep~11/extra/root/STRabc/status',
    );
  });

  it('leaves the suffix raw', () => {
    expect(batchRootPath('d', 'b', 'configuration')).toBe(
      '/deployments/d/extra/root/b/configuration',
    );
  });
});
