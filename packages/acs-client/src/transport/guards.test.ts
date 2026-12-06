import { describe, expect, it } from 'vitest';
import { isAcsError } from './error';
import { requireAppId, requireDeployment } from './guards';

describe('requireAppId', () => {
  it('returns the appId when present', () => {
    expect(requireAppId({ appId: 'app-1' })).toBe('app-1');
  });
  it('throws a tagged AcsError when missing/empty', () => {
    try {
      requireAppId({ appId: undefined }, 'getAppConf');
      throw new Error('should have thrown');
    } catch (e) {
      expect(isAcsError(e)).toBe(true);
      if (isAcsError(e)) expect(e.message).toContain('getAppConf');
    }
    expect(() => requireAppId({ appId: '' })).toThrow();
  });
});

describe('requireDeployment', () => {
  it('returns the explicit deployment', () => {
    expect(requireDeployment({ deploymentId: 'deployment' })).toBe(
      'deployment',
    );
  });
  it('throws a tagged AcsError when deployment is missing', () => {
    try {
      requireDeployment({ deploymentId: undefined }, 'triggerClaim');
      throw new Error('should have thrown');
    } catch (e) {
      expect(isAcsError(e)).toBe(true);
      if (isAcsError(e)) expect(e.message).toContain('triggerClaim');
    }
  });
});
