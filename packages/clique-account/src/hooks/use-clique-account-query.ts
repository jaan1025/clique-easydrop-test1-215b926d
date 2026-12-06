import { useMemo } from 'react';
import { getAccountInfo } from '../apis';
import { useJWT } from '../stores/jwt';
import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';
import { cliqueAccountKeys } from '../query-keys';

export const cliqueAccountQueryOptions = (params: { jwt: string | undefined }) =>
  queryOptions({
    queryKey: cliqueAccountKeys.account({ jwt: params.jwt }),
    queryFn: params.jwt ? () => getAccountInfo() : skipToken,
  });

export const useCliqueAccountQuery = (params?: { jwtKey?: string }) => {
  const { jwtKey } = params ?? {};

  const { map: jwtMap } = useJWT();
  const jwt = useMemo(() => {
    if (jwtKey) {
      return jwtMap[jwtKey];
    }
    return Object.values(jwtMap)[0];
  }, [jwtKey, jwtMap]);

  return useQuery(cliqueAccountQueryOptions({ jwt }));
};
