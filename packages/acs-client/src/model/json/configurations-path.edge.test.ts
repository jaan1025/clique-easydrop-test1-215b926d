import { describe, expect, it } from 'vitest';
import { configurationsPath } from './configurations-path';

// Characterization tests pinning the configurations JSON-Patch path builder.
// Escapes the deployment + code segments per RFC 6901; leaves the suffix raw.
describe('configurationsPath', () => {
  it('builds the base path (no suffix) escaping dep + code', () => {
    expect(configurationsPath('dep/1', 'STRabc')).toBe(
      '/deployments/dep~11/extra/configurations/STRabc',
    );
  });

  it('appends the suffix verbatim (suffix is not escaped)', () => {
    expect(configurationsPath('d', 'c', 'displayName')).toBe(
      '/deployments/d/extra/configurations/c/displayName',
    );
  });

  it('escapes ~ before / in both dep and code (RFC 6901 order)', () => {
    expect(configurationsPath('a~b', 'c/d', 'fallbackIdx')).toBe(
      '/deployments/a~0b/extra/configurations/c~1d/fallbackIdx',
    );
  });

  it('empty segments produce empty escaped slots', () => {
    expect(configurationsPath('', '')).toBe(
      '/deployments//extra/configurations/',
    );
  });

  it('suffix containing a slash is left raw (caller-owned tail)', () => {
    expect(configurationsPath('d', 'c', 'a/b')).toBe(
      '/deployments/d/extra/configurations/c/a/b',
    );
  });
});
