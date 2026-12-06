import { describe, expect, it } from 'vitest';

import { toWireScope } from './wire-scope';

describe('toWireScope', () => {
  it('maps organizationId → appId and projectId → deploymentId', () => {
    expect(toWireScope({ organizationId: 'org1', projectId: 'proj1' })).toEqual({
      appId: 'org1',
      deploymentId: 'proj1',
    });
  });

  it('leaves deploymentId undefined for app-scoped input', () => {
    expect(toWireScope({ organizationId: 'org1' })).toEqual({
      appId: 'org1',
      deploymentId: undefined,
    });
  });

  it('preserves organization and project identifiers verbatim', () => {
    expect(toWireScope({ organizationId: 'OrG-1', projectId: 'PrOj' })).toEqual({
      appId: 'OrG-1',
      deploymentId: 'PrOj',
    });
  });
});
