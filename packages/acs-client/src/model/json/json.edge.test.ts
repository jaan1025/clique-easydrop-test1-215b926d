import { describe, expect, it } from 'vitest';

import { batchRootPath } from './batch-path';
import { patchOp } from './patch';
import { escapeJsonPointerSegment } from './pointer';

/**
 * EDGE-CASE characterization. `json.test.ts` covers the common shapes; this
 * file pins the RFC-6901 escape edges (empty segment, repeated/adjacent
 * specials, escape ORDER) and the `patchOp` value-presence edges — the bytes
 * that become JSON-Patch paths sent to the backend.
 */

describe('escapeJsonPointerSegment (RFC 6901 order + edges)', () => {
  it('empty string stays empty', () => {
    expect(escapeJsonPointerSegment('')).toBe('');
  });

  it('a string with no specials is returned unchanged', () => {
    expect(escapeJsonPointerSegment('plain-Name_123')).toBe('plain-Name_123');
  });

  it('escapes ~ BEFORE / so an existing ~1 is not mis-read as an escaped /', () => {
    // Order matters: if `/`→`~1` ran first, the `~` in the input would then be
    // escaped to `~0`, turning a literal "/" into "~01" instead of "~1".
    // `~1` literal in the source must come out as `~01` (the ~ escaped, 1 kept).
    expect(escapeJsonPointerSegment('~1')).toBe('~01');
    expect(escapeJsonPointerSegment('/')).toBe('~1');
    expect(escapeJsonPointerSegment('~')).toBe('~0');
  });

  it('handles adjacent and repeated specials', () => {
    expect(escapeJsonPointerSegment('//')).toBe('~1~1');
    expect(escapeJsonPointerSegment('~~')).toBe('~0~0');
    expect(escapeJsonPointerSegment('~/~/')).toBe('~0~1~0~1');
    expect(escapeJsonPointerSegment('a/b~c')).toBe('a~1b~0c');
  });
});

describe('patchOp value-presence edges', () => {
  it('add/replace keep the value key even when value is undefined', () => {
    const op = patchOp('add', '/a', undefined);
    expect(op).toEqual({ op: 'add', path: '/a', value: undefined });
    // the `value` key is structurally present (not omitted)
    expect('value' in op).toBe(true);
  });

  it('add/replace preserve falsy / nested values verbatim', () => {
    expect(patchOp('replace', '/a', 0)).toEqual({
      op: 'replace',
      path: '/a',
      value: 0,
    });
    expect(patchOp('replace', '/a', null)).toEqual({
      op: 'replace',
      path: '/a',
      value: null,
    });
    expect(patchOp('add', '/a', '')).toEqual({ op: 'add', path: '/a', value: '' });
    expect(patchOp('add', '/a', { k: [1, 2] })).toEqual({
      op: 'add',
      path: '/a',
      value: { k: [1, 2] },
    });
  });

  it('remove has NO value key (structurally distinct from add/replace)', () => {
    const op = patchOp('remove', '/a');
    expect(op).toEqual({ op: 'remove', path: '/a' });
    expect('value' in op).toBe(false);
  });
});

describe('batchRootPath (escapes dep + batch, leaves suffix raw)', () => {
  it('escapes a slash in the deployment segment', () => {
    expect(batchRootPath('dep/1', 'STRabc', 'status')).toBe(
      '/deployments/dep~11/extra/root/STRabc/status',
    );
  });

  it('escapes both ~ and / in deployment and batch segments', () => {
    expect(batchRootPath('a~b', 'c/d', 'configuration')).toBe(
      '/deployments/a~0b/extra/root/c~1d/configuration',
    );
  });

  it('empty deployment / batch segments produce empty path parts', () => {
    expect(batchRootPath('', '', 'root')).toBe(
      '/deployments//extra/root//root',
    );
  });

  it('leaves the suffix raw (caller-trusted, NOT escaped)', () => {
    // SUSPICIOUS-by-design: a suffix containing `/` is emitted verbatim, so the
    // caller owns suffix safety. Pins that contract.
    expect(batchRootPath('d', 'b', 'a/b')).toBe(
      '/deployments/d/extra/root/b/a/b',
    );
  });
});
