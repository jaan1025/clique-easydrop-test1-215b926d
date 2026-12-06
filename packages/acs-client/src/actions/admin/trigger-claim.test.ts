import { describe, expect, it, vi } from 'vitest';
import type { AcsClient } from '../../transport';
import { quoteTriggerClaim, triggerClaim } from './trigger-claim';

const makeClient = (response: unknown) => {
  const request = vi.fn().mockResolvedValue(response);
  const client = {
    kind: 'admin',
    request,
  } as unknown as AcsClient;
  return { client, request };
};

describe('quoteTriggerClaim', () => {
  it('posts WITHOUT extra (backend quote mode) and returns released', async () => {
    const { client, request } = makeClient({ released: '400', sig: null });

    const result = await quoteTriggerClaim(client, {
      appId: 'app-1',
      deploymentId: 'dep-1',
      batch: 'STR1',
      addressHandler: '0xabc',
    });

    expect(result).toEqual({ released: '400' });
    expect(request).toHaveBeenCalledWith('/admin/trigger_claim', {
      method: 'POST',
      body: {
        appId: 'app-1',
        deployment: 'dep-1',
        batch: 'STR1',
        addressHandler: '0xabc',
      },
    });
    const body = request.mock.calls[0]![1].body as Record<string, unknown>;
    expect('extra' in body).toBe(false);
  });

  it('uses the explicit deploymentId', async () => {
    const { client, request } = makeClient({ released: '0', sig: null });

    await quoteTriggerClaim(client, {
      appId: 'app-1',
      batch: 'STR1',
      addressHandler: '0xabc',
      deploymentId: 'dep-override',
    });

    expect(request.mock.calls[0]![1].body).toMatchObject({
      deployment: 'dep-override',
    });
  });
});

describe('triggerClaim', () => {
  it('returns released + sig when the relay signed', async () => {
    const { client } = makeClient({ released: '400', sig: '0xdead' });

    await expect(
      triggerClaim(client, {
        appId: 'app-1',
        deploymentId: 'dep-1',
        batch: 'STR1',
        addressHandler: '0xabc',
        extra: '0x00',
      }),
    ).resolves.toEqual({ released: '400', sig: '0xdead' });
  });

  it('throws when the relay returned no signature (quote-shaped response)', async () => {
    const { client } = makeClient({ released: '400', sig: null });

    await expect(
      triggerClaim(client, {
        appId: 'app-1',
        deploymentId: 'dep-1',
        batch: 'STR1',
        addressHandler: '0xabc',
        extra: '0x00',
      }),
    ).rejects.toThrow(/signature/i);
  });
});
