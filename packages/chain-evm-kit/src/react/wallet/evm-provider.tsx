'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { WagmiProvider } from 'wagmi';
import { getWagmiConfig } from '../../config/wagmi-config';

/**
 * Hosts the app's AppKit-backed wagmi config after hydration. The server and
 * the first client render agree while AppKit is only available in the browser.
 */
export function EvmProvider({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const config = mounted ? getWagmiConfig() : undefined;
  if (!config) return null;

  return <WagmiProvider config={config}>{children}</WagmiProvider>;
}
