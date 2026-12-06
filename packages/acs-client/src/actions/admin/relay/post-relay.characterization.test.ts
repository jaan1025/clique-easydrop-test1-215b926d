import { describe, expect, it, vi } from 'vitest';
import type { AcsClient } from '../../../transport';
import { deployDistributor } from './deploy-distributor';
import { addLutAddresses } from './lut';
import { pauseDistributor } from './pause';

const fakeClient = (): AcsClient & { request: ReturnType<typeof vi.fn> } => {
  const request = vi.fn().mockResolvedValue({ txHash: '0xabc' });
  return {
    kind: 'admin',
    request,
  };
};

// Pins the exact relay request envelope (path, method, body, body key ORDER,
// timeoutMs) before the postRelay extraction. Must stay byte-identical after.
describe('relay request envelope (characterization)', () => {
  it('deployDistributor: path/method/body/key-order/timeout are exact', async () => {
    const client = fakeClient();
    await deployDistributor(client, {
      appId: 'app-1',
      deploymentId: 'dep-1',
      projectAdmin: '0xadmin',
      deployer: '0xdeployer',
      signer: '0xsigner',
      token: '0xtoken',
      vault: '0xvault',
      dynamicRecipient: false,
      isWrappedToken: true,
    });

    const [path, options] = client.request.mock.calls[0];
    expect(path).toBe('/admin/relay/distributor/deploy');
    expect(options.method).toBe('POST');
    expect(options.timeoutMs).toBe(120_000);
    expect(options.body).toEqual({
      appId: 'app-1',
      deployment: 'dep-1',
      projectAdmin: '0xadmin',
      deployer: '0xdeployer',
      signer: '0xsigner',
      token: '0xtoken',
      vault: '0xvault',
      dynamicRecipient: false,
      isWrappedToken: true,
    });
    // Body key order is byte-critical (JSON serialization order).
    expect(Object.keys(options.body)).toEqual([
      'appId',
      'deployment',
      'projectAdmin',
      'deployer',
      'signer',
      'token',
      'vault',
      'dynamicRecipient',
      'isWrappedToken',
    ]);
  });

  it('pauseDistributor: no timeoutMs override (relay default applies)', async () => {
    const client = fakeClient();
    await pauseDistributor(client, {
      appId: 'app-1',
      deploymentId: 'dep-1',
      projectAdmin: '0xadmin',
    });

    const [path, options] = client.request.mock.calls[0];
    expect(path).toBe('/admin/relay/distributor/pause');
    expect(options.method).toBe('POST');
    expect(options.timeoutMs).toBeUndefined();
    expect(options.body).toEqual({
      appId: 'app-1',
      deployment: 'dep-1',
      projectAdmin: '0xadmin',
    });
    expect(Object.keys(options.body)).toEqual([
      'appId',
      'deployment',
      'projectAdmin',
    ]);
  });

  it('addLutAddresses: path/method/body/key-order/timeout are exact', async () => {
    const client = fakeClient();
    await addLutAddresses(client, {
      appId: 'app-1',
      deploymentId: 'dep-1',
      addresses: ['So111', 'So222'],
    });

    const [path, options] = client.request.mock.calls[0];
    expect(path).toBe('/admin/relay/lut/add-addresses');
    expect(options.method).toBe('POST');
    expect(options.timeoutMs).toBe(120_000);
    expect(options.body).toEqual({
      appId: 'app-1',
      deployment: 'dep-1',
      addresses: ['So111', 'So222'],
    });
    expect(Object.keys(options.body)).toEqual([
      'appId',
      'deployment',
      'addresses',
    ]);
  });
});
