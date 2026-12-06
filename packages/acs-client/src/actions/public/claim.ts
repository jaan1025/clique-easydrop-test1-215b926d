import type { AcsClient } from '../../transport';
import { requireAppId, requireDeployment } from '../../transport';
import type {
  GetClaimDataParams,
  PaymasterClaimParams,
  QuoteClaimDataParams,
} from '../claim-payload';

/**
 * Quote mode of `POST /claim`: posting WITHOUT `extra` makes the backend run
 * `check_release` (the org's `partialClaim` provider) and return the cumulative
 * `released` cap — no relay signature is produced. The backend verifies the ToS
 * wallet signature BEFORE computing the release, so a quote is only possible
 * after the user has connected + ToS-signed (same prerequisite as the claim).
 */
export const quoteClaimData = async (
  client: AcsClient,
  params: QuoteClaimDataParams,
): Promise<{ released: string }> => {
  const deployment = requireDeployment(params, 'quoteClaimData');
  const { appId: _appId, deploymentId: _deploymentId, ...rest } = params;
  const { released } = await client.request<{
    released: string;
    sig: `0x${string}` | null;
  }>('/claim', {
    method: 'POST',
    body: {
      appId: requireAppId(params, 'quoteClaimData'),
      deployment,
      ...rest,
      addressHandler: params.addressHandler,
    },
  });
  return { released };
};

export const getClaimData = (client: AcsClient, params: GetClaimDataParams) => {
  const deployment = requireDeployment(params, 'getClaimData');
  const { appId: _appId, deploymentId: _deploymentId, ...rest } = params;
  return client.request<
    { sig: `0x${string}` | null; released: string } & Record<string, unknown>
  >('/claim', {
    method: 'POST',
    body: {
      appId: requireAppId(params, 'getClaimData'),
      deployment,
      ...rest,
      addressHandler: params.addressHandler,
    },
  });
};

export const paymasterClaim = (
  client: AcsClient,
  params: PaymasterClaimParams,
) => {
  const deployment = requireDeployment(params, 'paymasterClaim');
  const { appId: _appId, deploymentId: _deploymentId, ...rest } = params;
  return client.request<{ txHash: string }>('/relay/claim', {
    method: 'POST',
    body: {
      appId: requireAppId(params, 'paymasterClaim'),
      deployment,
      ...rest,
    },
  });
};
