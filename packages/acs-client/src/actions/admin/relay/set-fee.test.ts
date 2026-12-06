import { describe, expect, it, vi } from 'vitest';
import type { AcsClient } from '../../../transport';
import { setFee } from './set-fee';

const fakeClient = (): AcsClient & { request: ReturnType<typeof vi.fn> } => {
  const request = vi.fn().mockResolvedValue({ txHash: '0xabc' });
  return {
    kind: 'admin',
    request,
  };
};

describe('setFee wire transform (golden)', () => {
  it('snake-cases the singleTierFeeRate inner fields, passes fixedFee through', async () => {
    const client = fakeClient();
    await setFee(client, {
      appId: 'app-1',
      deploymentId: 'dep-1',
      projectAdmin: '0xadmin',
      batchRoot: '0xroot',
      feeMode: {
        singleTierFeeRate: { feeRate: '100', minFee: '1', maxFee: '999' },
      },
    });
    expect(client.request.mock.calls[0][1].body).toEqual({
      appId: 'app-1',
      deployment: 'dep-1',
      projectAdmin: '0xadmin',
      batchRoot: '0xroot',
      feeMode: {
        singleTierFeeRate: { fee_rate: '100', min_fee: '1', max_fee: '999' },
      },
    });

    const client2 = fakeClient();
    await setFee(client2, {
      appId: 'app-1',
      deploymentId: 'dep-1',
      projectAdmin: '0xadmin',
      batchRoot: '0xroot',
      feeMode: { fixedFee: '42' },
    });
    expect(client2.request.mock.calls[0][1].body.feeMode).toEqual({
      fixedFee: '42',
    });
  });
});
