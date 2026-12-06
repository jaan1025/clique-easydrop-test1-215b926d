import type { AppScope } from '../../model';
import type { AcsClient } from '../../transport';
import { requireAppId } from '../../transport';
import type { ToSResponse } from '../../model';

export const getToSMessage = (client: AcsClient, params: AppScope) =>
  client.request<ToSResponse>(
    `/tos_message/${requireAppId(params, 'getToSMessage')}`,
  );
