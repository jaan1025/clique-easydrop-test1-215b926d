/* eslint-disable turbo/no-undeclared-env-vars */

// Template-local env-var surface (carried over from the old `@airdrop/shared`
// env door — names and parsing are a deployment contract, do not rename).
// Consumers import from `@airdrop/shared/env`.

// =============================================================================
// APP CONFIGURATION
// =============================================================================
export const clqAppId = process.env.NEXT_PUBLIC_CLQ_APP_ID || '';
export const domain = process.env.NEXT_PUBLIC_DOMAIN;
export const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || '/api';
export const authApiBaseUrl =
  process.env.NEXT_PUBLIC_AUTH_API_BASE_URL || 'https://auth-api.clique.tech';

// =============================================================================
// ACS CONFIGURATION
// =============================================================================
export const acsAppId = process.env.NEXT_PUBLIC_ACS_APP_ID || '';
export const acsDeployment =
  process.env.NEXT_PUBLIC_ACS_DEPLOYMENT || 'Distributor';
export const acsTargetBatch = process.env.NEXT_PUBLIC_ACS_TARGET_BATCH;
export const acsApiBaseUrl =
  process.env.NEXT_PUBLIC_ACS_API_BASE_URL || 'https://acs-v4.clique.tech';

// =============================================================================
// BLOCKCHAIN CONFIGURATION
// =============================================================================
// NaN when unset — callers guard (legacy contract).
export const chainId = Number(process.env.NEXT_PUBLIC_CHAIN_ID);

export const walletConnectProjectId =
  process.env.NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID ||
  '654db4301c85b3387f94574b85add4e7';
export const paymasterApiBaseUrl =
  process.env.NEXT_PUBLIC_PAYMASTER_API_BASE_URL ||
  'https://paymaster-api.clique.tech';

// =============================================================================
// TIME CONTROL
// =============================================================================
export const startAt = process.env.NEXT_PUBLIC_START_AT
  ? Number(process.env.NEXT_PUBLIC_START_AT)
  : undefined;
// Server-side names — deliberately NOT NEXT_PUBLIC_-prefixed (middleware-only).
export const endAt = process.env.END_AT
  ? Number(process.env.END_AT)
  : undefined;
export const maintenanceUntil = process.env.MAINTENANCE_UNTIL
  ? Number(process.env.MAINTENANCE_UNTIL)
  : undefined;

// =============================================================================
// ANALYTICS & TRACKING
// =============================================================================
export const appInsightsConnectionString =
  process.env.NEXT_PUBLIC_APP_INSIGHTS_CONNECTION_STRING;
export const appInsightsRoleName =
  process.env.NEXT_PUBLIC_APP_INSIGHTS_ROLE_NAME;
export const gtagId = process.env.NEXT_PUBLIC_GTAG;

// =============================================================================
// SENTRY ERROR TRACKING
// =============================================================================
export const sentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
export const sentryOrg = process.env.SENTRY_ORG || '2046inc-xyz';
export const sentryProject = process.env.SENTRY_PROJECT;

// =============================================================================
// IP BLOCKING CONFIGURATION
// =============================================================================
export const ipInfoApiBaseUrl = process.env.NEXT_PUBLIC_IP_INFO_API_BASE_URL;
export const ipInfoApiKey = process.env.IP_INFO_API_KEY;
export const ipBlockerGeoConfig = (process.env.IP_BLOCKER_GEO_CONFIG || '')
  .split('|')
  .filter(Boolean);
export const ipBlockerVpnConfig = (process.env.IP_BLOCKER_VPN_CONFIG || '')
  .split('|')
  .filter(Boolean);
export const ipBlockerWhitelist = (process.env.IP_BLOCKER_WHITELIST || '')
  .split(',')
  .filter(Boolean);
// Truthy-string coercion: any non-empty value (even "false") enables it.
export const allowDisableBlocking = Boolean(
  process.env.NEXT_PUBLIC_ALLOW_DISABLE_BLOCKING,
);

// =============================================================================
// FILE SYSTEM CONFIGURATION
// =============================================================================
export const extAssetsDir = process.env.EXT_ASSETS_DIR || '/ext_assets';
export const merkleProofsFilename =
  process.env.MERKLE_PROOFS_FILENAME || 'proofs.json';
export const regAllocationsFilename =
  process.env.REG_ALLOCATIONS_FILENAME || 'reg_allocations.json';
export const regAllocationsApiKey = process.env.REG_ALLOCATIONS_API_KEY || '';

// =============================================================================
// POU CONFIGURATION
// =============================================================================
export const pouVerifierDID = process.env.NEXT_PUBLIC_POU_VERIFIER_DID;
export const pouWalletProvider =
  process.env.NEXT_PUBLIC_POU_WALLET_PROVIDER ||
  'https://wallet.billions.network';
export const veryaiClientId = process.env.NEXT_PUBLIC_VERY_AI_CLIENT_ID || '';
