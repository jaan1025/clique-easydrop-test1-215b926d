import { describe, expect, it, vi } from 'vitest';
import type { AcsClient } from '../../transport';
import { quoteClaimData } from './claim';

const makeClient = (response: unknown) => {
  const request = vi.fn().mockResolvedValue(response);
  const client = {
    kind: 'public',
    request,
  } as unknown as AcsClient;
  return { client, request };
};

describe('quoteClaimData', () => {
  it('posts WITHOUT extra (backend quote mode) and returns released', async () => {
    const { client, request } = makeClient({ released: '400', sig: null });

    const result = await quoteClaimData(client, {
      appId: 'app-1',
      deploymentId: 'dep-1',
      batch: 'STR1',
      addressHandler: '0xAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAa',
      sig: '0xtos',
    });

    expect(result).toEqual({ released: '400' });
    expect(request).toHaveBeenCalledWith('/claim', {
      method: 'POST',
      body: {
        appId: 'app-1',
        deployment: 'dep-1',
        batch: 'STR1',
        // Handler identity retains its original case.
        addressHandler: '0xAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAa',
        sig: '0xtos',
      },
    });
    const body = request.mock.calls[0]![1].body as Record<string, unknown>;
    expect('extra' in body).toBe(false);
  });

  it('uses the explicit deploymentId', async () => {
    const { client, request } = makeClient({ released: '0', sig: null });

    await quoteClaimData(client, {
      appId: 'app-1',
      batch: 'STR1',
      addressHandler: 'abc',
      sig: '0xtos',
      deploymentId: 'dep-override',
    });

    expect(request.mock.calls[0]![1].body).toMatchObject({
      deployment: 'dep-override',
    });
  });
});

it('preserves the raw handler and walletSet for the signing request', async () => {
  const { getClaimData } = await import('./claim');
  const { client, request } = makeClient({ released: '100', sig: '0xsigned' });
  const handler = '0x52908400098527886E0F7030069857D2E4169EE7';
  await getClaimData(client, {
    appId: 'app-1',
    deploymentId: 'dep-1',
    batch: 'batch',
    addressHandler: handler,
    walletSet: 'evm',
    sig: '0xtos',
    extra: '0xextra',
  });
  expect(request).toHaveBeenCalledWith(
    '/claim',
    expect.objectContaining({
      body: expect.objectContaining({
        addressHandler: handler,
        walletSet: 'evm',
      }),
    }),
  );
});
