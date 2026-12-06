import { afterEach, describe, expect, it, vi } from 'vitest';

// The vars module reads `process.env` at load time, so every case stubs the
// env first and re-imports a fresh module instance.
const load = async () => {
  vi.resetModules();
  return import('./index');
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('env vars — defaults when unset', () => {
  it('applies the documented fallbacks', async () => {
    const vars = await load();
    expect(vars.acsAppId).toBe('');
    expect(vars.acsDeployment).toBe('Distributor');
    expect(vars.acsTargetBatch).toBeUndefined();
    expect(vars.acsApiBaseUrl).toBe('https://acs-v4.clique.tech');
    expect(vars.clqAppId).toBe('');
    expect(vars.domain).toBeUndefined();
    expect(vars.apiBaseUrl).toBe('/api');
    expect(vars.authApiBaseUrl).toBe('https://auth-api.clique.tech');
    expect(vars.walletConnectProjectId).toBe(
      '654db4301c85b3387f94574b85add4e7',
    );
    expect(vars.paymasterApiBaseUrl).toBe('https://paymaster-api.clique.tech');
    expect(vars.extAssetsDir).toBe('/ext_assets');
    expect(vars.merkleProofsFilename).toBe('proofs.json');
    expect(vars.regAllocationsFilename).toBe('reg_allocations.json');
    expect(vars.regAllocationsApiKey).toBe('');
    expect(vars.pouWalletProvider).toBe('https://wallet.billions.network');
    expect(vars.veryaiClientId).toBe('');
    expect(vars.sentryOrg).toBe('2046inc-xyz');
  });

  it('numeric time-control vars stay undefined when unset', async () => {
    const vars = await load();
    expect(vars.startAt).toBeUndefined();
    expect(vars.endAt).toBeUndefined();
    expect(vars.maintenanceUntil).toBeUndefined();
  });

  it('chainId is NaN when unset (legacy behavior, callers guard)', async () => {
    const vars = await load();
    expect(Number.isNaN(vars.chainId)).toBe(true);
  });

  it('list-shaped blocking vars default to empty arrays', async () => {
    const vars = await load();
    expect(vars.ipBlockerGeoConfig).toEqual([]);
    expect(vars.ipBlockerVpnConfig).toEqual([]);
    expect(vars.ipBlockerWhitelist).toEqual([]);
    expect(vars.allowDisableBlocking).toBe(false);
  });
});

describe('env vars — parsing set values', () => {
  it('reads plain string vars', async () => {
    vi.stubEnv('NEXT_PUBLIC_ACS_APP_ID', 'app-1');
    vi.stubEnv('NEXT_PUBLIC_ACS_DEPLOYMENT', 'LockDrop');
    vi.stubEnv('NEXT_PUBLIC_ACS_TARGET_BATCH', 'batch-7');
    vi.stubEnv('NEXT_PUBLIC_CLQ_APP_ID', 'eigen');
    vi.stubEnv('NEXT_PUBLIC_DOMAIN', 'claim.example.com');
    const vars = await load();
    expect(vars.acsAppId).toBe('app-1');
    expect(vars.acsDeployment).toBe('LockDrop');
    expect(vars.acsTargetBatch).toBe('batch-7');
    expect(vars.clqAppId).toBe('eigen');
    expect(vars.domain).toBe('claim.example.com');
  });

  it('numbers chainId / startAt; endAt + maintenanceUntil read the SERVER-side names', async () => {
    vi.stubEnv('NEXT_PUBLIC_CHAIN_ID', '8453');
    vi.stubEnv('NEXT_PUBLIC_START_AT', '1782743397000');
    // deliberately NOT NEXT_PUBLIC_-prefixed in the legacy contract:
    vi.stubEnv('END_AT', '1782744000000');
    vi.stubEnv('MAINTENANCE_UNTIL', '1782745000000');
    const vars = await load();
    expect(vars.chainId).toBe(8453);
    expect(vars.startAt).toBe(1782743397000);
    expect(vars.endAt).toBe(1782744000000);
    expect(vars.maintenanceUntil).toBe(1782745000000);
  });

  it('splits geo/vpn configs on "|" and the whitelist on ","', async () => {
    vi.stubEnv('IP_BLOCKER_GEO_CONFIG', 'US|CN||KP');
    vi.stubEnv('IP_BLOCKER_VPN_CONFIG', 'strict');
    vi.stubEnv('IP_BLOCKER_WHITELIST', '1.2.3.4,5.6.7.8,');
    const vars = await load();
    expect(vars.ipBlockerGeoConfig).toEqual(['US', 'CN', 'KP']);
    expect(vars.ipBlockerVpnConfig).toEqual(['strict']);
    expect(vars.ipBlockerWhitelist).toEqual(['1.2.3.4', '5.6.7.8']);
  });

  it('allowDisableBlocking is truthy-string coercion — even "false" enables it (legacy gotcha)', async () => {
    vi.stubEnv('NEXT_PUBLIC_ALLOW_DISABLE_BLOCKING', 'false');
    const vars = await load();
    expect(vars.allowDisableBlocking).toBe(true);
  });
});
