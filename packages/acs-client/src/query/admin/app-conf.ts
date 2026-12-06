import type { ReadAppScope } from '../../model';
import {
  skipToken,
  type UseMutationOptions,
  type UseQueryOptions,
} from '@tanstack/react-query';
import type { AcsClient } from '../../transport';
import {
  getAppConf,
  patchAppConf,
  type PatchAppConfParams,
} from '../../actions/admin/app-conf';
import { acsKeys } from '../keys';
import type { AppConf } from '../../model';

export type AdminAppConfQueryKey = ReturnType<typeof acsKeys.admin.appConf>;

export const appConfQueryOptions = (client: AcsClient, { appId }: ReadAppScope) =>
  ({
    queryKey: acsKeys.admin.appConf(appId),
    queryFn: appId ? () => getAppConf(client, { appId }) : skipToken,
  }) satisfies UseQueryOptions<AppConf, Error, AppConf, AdminAppConfQueryKey>;

export type UpdateAppConfData = Awaited<ReturnType<typeof patchAppConf>>;

export const updateAppConfMutationOptions = (client: AcsClient) =>
  ({
    mutationFn: (variables: PatchAppConfParams) =>
      patchAppConf(client, variables),
    mutationKey: [...acsKeys.admin.all(), 'updateAppConf'] as const,
  }) satisfies UseMutationOptions<UpdateAppConfData, Error, PatchAppConfParams>;
