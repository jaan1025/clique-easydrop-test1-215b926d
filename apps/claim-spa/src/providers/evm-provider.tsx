import { initAppKit } from '@airdrop/chain-evm-kit/config';
import { EvmProvider } from '@airdrop/chain-evm-kit/react';
import { TermsSigningProvider } from '@airdrop/tos-signer-base';
import { walletConnectProjectId } from '@airdrop/shared/env';
import { isBrowser } from '@airdrop/shared/utils';
import { useTheme } from 'next-themes';
import { useEffect } from 'react';
import { ToSDialog } from '@/components/tos-dialog';
import { EVM_TRANSPORTS, EVM_CHAINS } from '@/evm/chains';

// AppKit must boot at module scope — before any React render — never inside a
// render: booting during render interleaves AppKit's async session restore with
// hydration and wagmi's `reconnectOnMount`, corrupting its per-namespace network
// state (products-repo precedent: `ensureAppKit`). Server-side `createAppKit`
// would fail (registers custom elements), so gate by browser; SSR renders null.
// All supported chains are registered up front — no per-deployment chainId init.
const appKit = isBrowser()
  ? initAppKit({
      projectId: walletConnectProjectId,
      chains: EVM_CHAINS,
      transports: EVM_TRANSPORTS,
      metadata: { name: 'Airdrop', description: 'Airdrop Claim' },
      features: {
        email: false,
        socials: false,
      },
      themeMode: 'dark',
      themeVariables: {
        '--apkt-accent': 'var(--accent)',
        '--apkt-color-mix-strength': 10,
        '--apkt-font-family': 'var(--font-app-sans)',
        '--apkt-font-size-master': '10px',
        '--apkt-border-radius-master': '2px',
        '--apkt-z-index': 10000,
      },
    })
  : undefined;

export const EVMProvider = (props: { children: React.ReactNode }) => {
  const { children } = props;

  const { resolvedTheme } = useTheme();

  useEffect(() => {
    if (!appKit || !resolvedTheme) return;
    appKit.modal.setThemeMode(resolvedTheme === 'dark' ? 'dark' : 'light');
  }, [resolvedTheme]);

  return (
    <EvmProvider>
      <TermsSigningProvider Dialog={ToSDialog}>{children}</TermsSigningProvider>
    </EvmProvider>
  );
};
