import type { AppScope } from '../../model';
import type { AcsClient } from '../../transport';
import { requireAppId } from '../../transport';
import type { RelayerResponse } from '../../model';

export const getRelayers = (client: AcsClient, params: AppScope) =>
  client.request<RelayerResponse[]>(
    `/admin/relayer/${requireAppId(params, 'getRelayers')}`,
  );

export interface CreateRelayerParams extends AppScope {
  chainId: string;
  online?: boolean;
}

export const createRelayer = (client: AcsClient, params: CreateRelayerParams) =>
  client.request<Pick<RelayerResponse, 'address' | 'chainId'>>(
    '/admin/relayer/create',
    {
      method: 'POST',
      body: {
        appId: requireAppId(params, 'createRelayer'),
        chainId: params.chainId,
        online: params.online ?? false,
      },
    },
  );
