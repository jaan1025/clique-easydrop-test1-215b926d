import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mainnet, polygon } from 'viem/chains';
import { fallback, http } from 'viem';
import type { InitAppKitOptions } from './wagmi-config';

// The reown SDK touches the DOM (custom-element registration) — mock the two
// entry points so `construct` is observable in node. The mocks live in
// `vi.hoisted` so their call counts survive `vi.resetModules` (which clears the
// module cache — our HMR stand-in — but not the mock registry).
const mocks = vi.hoisted(() => {
  const createAppKit = vi.fn(() => ({ __mock: 'modal' }));
  const WagmiAdapter = vi.fn(function (
    this: { wagmiConfig: unknown },
    _options: unknown,
  ) {
    this.wagmiConfig = { __mock: 'wagmiConfig' };
  });
  return { createAppKit, WagmiAdapter };
});
vi.mock('@reown/appkit/react', () => ({ createAppKit: mocks.createAppKit }));
vi.mock('@reown/appkit-adapter-wagmi', () => ({
  WagmiAdapter: mocks.WagmiAdapter,
}));

interface AppKitGlobals {
  __cliqueAppKitModal?: unknown;
  __cliqueWagmiConfig?: unknown;
}
const globalCache = globalThis as AppKitGlobals;

// Strip line + block comments so a source-level assertion targets executable
// code only (the module's explanatory comment legitimately names
// `import.meta.env.DEV`).
const stripComments = (src: string): string =>
  src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

const OPTIONS: InitAppKitOptions = {
  projectId: 'test-project',
  chains: [mainnet, polygon],
  transports: {
    [mainnet.id]: fallback([
      http('https://first.example'),
      http('https://second.example'),
    ]),
    [polygon.id]: http(),
  },
};

afterEach(() => {
  delete globalCache.__cliqueAppKitModal;
  delete globalCache.__cliqueWagmiConfig;
  vi.resetModules();
  mocks.createAppKit.mockClear();
  mocks.WagmiAdapter.mockClear();
});

describe('initAppKit HMR guard (unconditional globalThis cache)', () => {
  it('passes app-owned chains and transports unchanged to the adapter', async () => {
    const { initAppKit } = await import('./wagmi-config');
    initAppKit(OPTIONS);
    expect(mocks.WagmiAdapter).toHaveBeenCalledWith(
      expect.objectContaining({
        networks: OPTIONS.chains,
        transports: OPTIONS.transports,
      }),
    );
    const passed = mocks.WagmiAdapter.mock.calls[0]?.[0] as {
      transports: unknown;
    };
    expect(passed.transports).toBe(OPTIONS.transports);
  });

  it('constructs once; repeated calls return the same instance', async () => {
    const { initAppKit } = await import('./wagmi-config');
    const first = initAppKit(OPTIONS);
    const second = initAppKit(OPTIONS);
    expect(second).toBe(first);
    expect(mocks.createAppKit).toHaveBeenCalledTimes(1);
  });

  it('carries no import.meta / isDev gate, so the cache survives a non-dev (prod) re-eval', async () => {
    // The regression this guards: re-introducing a dev-only gate around the
    // global cache. Such a gate re-registers custom elements on a prod re-eval
    // and crashes (NotSupportedError) — the exact failure the unconditional
    // cache prevents.
    //
    // It cannot be reproduced behaviorally here: under vitest 4 each module
    // materializes its OWN `import.meta.env` object (cross-module writes do not
    // propagate) and `vi.stubEnv` does not recompute `DEV`, so the module under
    // test always sees `DEV === true`. With DEV true the old dev-gated impl is
    // behaviorally indistinguishable from this one — the sibling tests below
    // would pass on both. So the gate is guarded deterministically at the
    // source: the executable code must read no `import.meta` and define no
    // `isDev` (the two hallmarks of the pre-campaign dev gate).
    const code = stripComments(
      readFileSync(
        fileURLToPath(new URL('./wagmi-config.ts', import.meta.url)),
        'utf8',
      ),
    );
    expect(code).not.toMatch(/import\.meta/);
    expect(code).not.toMatch(/\bisDev\b/);

    // Behavior the source rule protects: reuse identity across a fresh module
    // scope, constructing exactly once.
    const before = await import('./wagmi-config');
    const first = before.initAppKit(OPTIONS);

    vi.resetModules();
    const after = await import('./wagmi-config');
    const second = after.initAppKit(OPTIONS);

    expect(second.modal).toBe(first.modal);
    expect(second.wagmiConfig).toBe(first.wagmiConfig);
    expect(after.getAppKit()).toBe(first.modal);
    expect(after.getWagmiConfig()).toBe(first.wagmiConfig);
    expect(mocks.createAppKit).toHaveBeenCalledTimes(1);
  });

  it('module re-eval reuses the globalThis-cached instance instead of re-registering', async () => {
    const before = await import('./wagmi-config');
    const first = before.initAppKit(OPTIONS);

    // HMR = fresh module scope, same globalThis.
    vi.resetModules();
    const after = await import('./wagmi-config');
    const second = after.initAppKit(OPTIONS);

    expect(second.modal).toBe(first.modal);
    expect(second.wagmiConfig).toBe(first.wagmiConfig);
    expect(mocks.createAppKit).toHaveBeenCalledTimes(1);
  });

  it('getAppKit / getWagmiConfig resolve from the global after re-eval, without re-init', async () => {
    const before = await import('./wagmi-config');
    const first = before.initAppKit(OPTIONS);

    vi.resetModules();
    const after = await import('./wagmi-config');
    expect(after.getAppKit()).toBe(first.modal);
    expect(after.getWagmiConfig()).toBe(first.wagmiConfig);
    expect(mocks.createAppKit).toHaveBeenCalledTimes(1);
  });

  it('returns undefined from the getters before any init', async () => {
    const { getAppKit, getWagmiConfig } = await import('./wagmi-config');
    expect(getAppKit()).toBeUndefined();
    expect(getWagmiConfig()).toBeUndefined();
  });
});
