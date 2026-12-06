import type { ReadAppScope } from '../../model';
import { skipToken, type UseQueryOptions } from '@tanstack/react-query';
import type { AcsClient } from '../../transport';
import { getToSMessage } from '../../actions/public/tos';
import { acsKeys } from '../keys';
import { buildTosHash } from '../../model';

export interface ToSData {
  template: string;
  content: string;
  hash: `0x${string}`;
}

export type ToSQueryKey = ReturnType<typeof acsKeys.public.tos>;

export const tosQueryOptions = (client: AcsClient, { appId }: ReadAppScope) =>
  ({
    queryKey: acsKeys.public.tos(appId),
    queryFn: appId
      ? async (): Promise<ToSData> => {
          const res = await getToSMessage(client, { appId });
          const hash = await buildTosHash(res.tosMessage);
          return { template: res.tosTemplate, content: res.tosMessage, hash };
        }
      : skipToken,
    staleTime: Infinity,
    gcTime: Infinity,
  }) satisfies UseQueryOptions<ToSData, Error, ToSData, ToSQueryKey>;
