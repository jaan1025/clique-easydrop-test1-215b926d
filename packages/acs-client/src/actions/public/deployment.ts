import type { AppScope } from '../../model';
import type { AcsClient } from '../../transport';
import { requireAppId } from '../../transport';
import type { RoleKey } from '../../model';

export interface DeploymentResponse {
  chainId: string;
  roles: Partial<Record<RoleKey, string>>;
  /** ACS returns raw JSON for these fields. Narrow each value before use. */
  extra?: Partial<Record<'root' | 'version' | 'configurations', unknown>>;
}

export const getDeployment = (
  client: AcsClient,
  params: AppScope & { name: string },
) =>
  client.request<DeploymentResponse>('/deployment', {
    method: 'POST',
    body: { appId: requireAppId(params, 'getDeployment'), name: params.name },
  });
