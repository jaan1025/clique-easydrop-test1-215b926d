import { WagmiAdapter } from '@reown/appkit-adapter-wagmi';
import { createAppKit, type AppKit } from '@reown/appkit/react';
import type { AppKitNetwork } from '@reown/appkit/networks';
import type { Config } from 'wagmi';
import type { Chain, Transport } from 'viem';

export interface InitAppKitOptions {
  /** WalletConnect Cloud project ID. Apps must source this from their env. */
  projectId: string;
  chains: readonly [Chain, ...Chain[]];
  transports: Record<number, Transport>;
  metadata?: {
    name: string;
    description: string;
    url?: string;
    icons?: string[];
  };
  themeMode?: 'dark' | 'light';
  themeVariables?: Record<string, string | number>;
  /**
   * AppKit feature flags (email, socials, swaps, onramp, ...). Pass-through to
   * `createAppKit`; the type is sourced from AppKit so it tracks the SDK. Stays
   * generic here — branded/product defaults are set by the consuming app.
   */
  features?: Parameters<typeof createAppKit>[0]['features'];
}

export interface AppKitInstance {
  modal: AppKit;
  wagmiConfig: Config;
}

// Unconditional HMR guard (dev AND prod): `createAppKit` registers browser
// custom elements, and the browser's registry is once-only — a second
// registration throws NotSupportedError (community-known crash:
// reown-com/appkit#1371). Module re-eval is exactly what HMR does, so the
// surviving cache must live on `globalThis`, not in module scope. Deliberately
// NOT gated on a dev flag: dev detection is bundler-specific (under Next.js,
// Vite's `import.meta.env.DEV` is always false, so a dev-only gate was inert
// there), while the prod cost is one extra `globalThis` reference. The
// module-level `instance` below stays as the fast path; the global is the
// source of truth across re-evals.
interface AppKitGlobals {
  __cliqueAppKitModal?: AppKit;
  __cliqueWagmiConfig?: Config;
}
const appKitGlobals = globalThis as unknown as AppKitGlobals;

let instance: AppKitInstance | undefined;

const construct = (options: InitAppKitOptions): AppKitInstance => {
  const networks: [AppKitNetwork, ...AppKitNetwork[]] = [...options.chains];

  const wagmiAdapter = new WagmiAdapter({
    projectId: options.projectId,
    networks,
    ssr: false,
    transports: options.transports,
  });

  const fallbackUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  const modal = createAppKit({
    adapters: [wagmiAdapter],
    networks,
    projectId: options.projectId,
    metadata: {
      name: options.metadata?.name ?? 'Clique',
      description: options.metadata?.description ?? 'Clique',
      url: options.metadata?.url ?? fallbackUrl,
      icons: options.metadata?.icons ?? [],
    },
    themeMode: options.themeMode,
    themeVariables: options.themeVariables,
    features: options.features,
  });

  return { modal, wagmiConfig: wagmiAdapter.wagmiConfig };
};

export const initAppKit = (options: InitAppKitOptions): AppKitInstance => {
  if (instance) return instance;

  // Re-eval with a live global cache: rehydrate the fresh module scope instead
  // of constructing (and crashing on custom-element re-registration).
  if (appKitGlobals.__cliqueAppKitModal) {
    instance = {
      modal: appKitGlobals.__cliqueAppKitModal,
      wagmiConfig: appKitGlobals.__cliqueWagmiConfig!,
    };
    return instance;
  }

  instance = construct(options);
  appKitGlobals.__cliqueAppKitModal = instance.modal;
  appKitGlobals.__cliqueWagmiConfig = instance.wagmiConfig;
  return instance;
};

export const getAppKit = (): AppKit | undefined =>
  appKitGlobals.__cliqueAppKitModal ?? instance?.modal;

export const getWagmiConfig = (): Config | undefined =>
  appKitGlobals.__cliqueWagmiConfig ?? instance?.wagmiConfig;
