import type { ReadAppScope } from '../../model';
import { skipToken, type UseQueryOptions } from '@tanstack/react-query';
import type { AcsClient } from '../../transport';
import {
  getDeployment,
  type DeploymentResponse,
} from '../../actions/public/deployment';
import { acsKeys } from '../keys';

export type DeploymentQueryKey = ReturnType<typeof acsKeys.public.deployment>;

export const deploymentQueryOptions = (
  client: AcsClient,
  { appId, name }: ReadAppScope & { name: string | undefined },
) =>
  ({
    queryKey: acsKeys.public.deployment({
      appId,
      name,
    }),
    queryFn: appId && name ? () => getDeployment(client, { appId, name }) : skipToken,
    staleTime: Infinity,
    gcTime: Infinity,
  }) satisfies UseQueryOptions<
    DeploymentResponse,
    Error,
    DeploymentResponse,
    DeploymentQueryKey
  >;
