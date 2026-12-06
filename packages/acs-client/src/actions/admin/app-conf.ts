import type { AcsClient } from '../../transport';
import { requireAppId } from '../../transport';
import type { AppConf, AppScope, JsonPatchOp } from '../../model';

export const getAppConf = (client: AcsClient, params: AppScope) =>
  client.request<AppConf>(`/admin/app_conf/${requireAppId(params, 'getAppConf')}`);

export interface PatchAppConfParams extends AppScope {
  ops: JsonPatchOp[];
  migrationVersion: number;
}

export const patchAppConf = (client: AcsClient, params: PatchAppConfParams) =>
  client.request<{ migrationVersion: number }>(
    `/admin/app_conf/${requireAppId(params, 'patchAppConf')}`,
    {
      method: 'PATCH',
      body: { migrationVersion: params.migrationVersion, ops: params.ops },
    },
  );
