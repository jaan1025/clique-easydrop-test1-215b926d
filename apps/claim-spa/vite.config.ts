import { defineConfig, loadEnv } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig(({ mode }) => {
  const root = fileURLToPath(new URL('.', import.meta.url));
  const env = loadEnv(mode, root, '');
  const keys = [
    'NEXT_PUBLIC_ACS_API_BASE_URL',
    'NEXT_PUBLIC_ACS_APP_ID',
    'NEXT_PUBLIC_ACS_DEPLOYMENT',
    'NEXT_PUBLIC_ACS_TARGET_BATCH',
    'NEXT_PUBLIC_ALLOW_DISABLE_BLOCKING',
    'NEXT_PUBLIC_API_BASE_URL',
    'NEXT_PUBLIC_APP_INSIGHTS_CONNECTION_STRING',
    'NEXT_PUBLIC_APP_INSIGHTS_ROLE_NAME',
    'NEXT_PUBLIC_AUTH_API_BASE_URL',
    'NEXT_PUBLIC_CHAIN_ID',
    'NEXT_PUBLIC_CLQ_APP_ID',
    'NEXT_PUBLIC_DOMAIN',
    'NEXT_PUBLIC_GTAG',
    'NEXT_PUBLIC_IP_INFO_API_BASE_URL',
    'NEXT_PUBLIC_OTEL_EXPORTER_OTLP_ENDPOINT',
    'NEXT_PUBLIC_PAYMASTER_API_BASE_URL',
    'NEXT_PUBLIC_POU_VERIFIER_DID',
    'NEXT_PUBLIC_POU_WALLET_PROVIDER',
    'NEXT_PUBLIC_SENTRY_DSN',
    'NEXT_PUBLIC_START_AT',
    'NEXT_PUBLIC_VERY_AI_CLIENT_ID',
    'NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID',
  ];
  const define = Object.fromEntries(
    keys.map(key => [
      `process.env.${key}`,
      key in env ? JSON.stringify(env[key]) : 'undefined',
    ]),
  );
  for (const key of [
    'END_AT',
    'MAINTENANCE_UNTIL',
    'SENTRY_ORG',
    'SENTRY_PROJECT',
    'IP_INFO_API_KEY',
    'IP_BLOCKER_GEO_CONFIG',
    'IP_BLOCKER_VPN_CONFIG',
    'IP_BLOCKER_WHITELIST',
    'EXT_ASSETS_DIR',
    'MERKLE_PROOFS_FILENAME',
    'REG_ALLOCATIONS_FILENAME',
    'REG_ALLOCATIONS_API_KEY',
  ])
    define[`process.env.${key}`] = 'undefined';
  return {
    root,
    server: { port: 3100 },
    resolve: { tsconfigPaths: true, dedupe: ['wagmi', 'viem'] },
    define,
    plugins: [
      tailwindcss(),
      tanstackStart({
        spa: { enabled: true, prerender: { outputPath: '/index.html' } },
      }),
      react(),
    ],
  };
});
