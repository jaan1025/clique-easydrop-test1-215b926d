import type { DeploymentScope } from '../../../model';
import type { AcsClient } from '../../../transport';
import { requireAppId, requireDeployment } from '../../../transport';

/**
 * The shared relay request envelope. Every `/admin/relay/*` action is a
 * deployment-scoped POST with the same body skeleton:
 *
 *   { appId, deployment, ...rest }   // rest = params minus `appId` and `deploymentId`
 *
 * relayed on-chain by the backend (the browser never signs), returning the
 * resulting tx hash. The body key ORDER (`appId`, `deployment`, then the
 * spread remainder) is byte-critical — it is the JSON serialization order the
 * backend's relay endpoints consume.
 *
 * The default 120s timeout matches the relay path (on-chain confirmation is
 * slow); pause/unpause opt out by passing `timeoutMs: undefined`.
 */
export const postRelay = <TResult = { txHash: `0x${string}` }>(
  client: AcsClient,
  path: string,
  params: DeploymentScope,
  actionName: string,
  options: { timeoutMs?: number } = { timeoutMs: 120_000 },
): Promise<TResult> => {
  const deployment = requireDeployment(params, actionName);
  const { appId: _appId, deploymentId: _deploymentId, ...rest } = params;
  return client.request<TResult>(path, {
    method: 'POST',
    body: { appId: requireAppId(params, actionName), deployment, ...rest },
    timeoutMs: options.timeoutMs,
  });
};
