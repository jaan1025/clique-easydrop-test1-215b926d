import { usePersistFn } from '@airdrop/shared/hooks';
import * as apis from '../apis';
import { useJWT } from '../stores/jwt';
import { useState } from 'react';

export const useCliqueSignIn = () => {
  const [pendingItem, setPendingItem] = useState<string>();

  const { map: jwtMap, getJWT, setJWT } = useJWT();

  const signInWithEVM = usePersistFn(
    async (params: Parameters<typeof apis.signInWithEVM>[0]) => {
      try {
        setPendingItem('evm');
        const { jwtToken } = await apis.signInWithEVM(params);
        setJWT(params.address, jwtToken);
        return jwtToken;
      } finally {
        setPendingItem(undefined);
      }
    },
  );

  const signInWithSocial = usePersistFn(
    async (
      params: Parameters<typeof apis.signInWithSocial>[0] & {
        platform: string;
      },
    ) => {
      try {
        const { platform, ...rest } = params;
        setPendingItem(platform);
        const { jwtToken } = await apis.signInWithSocial({
          ...rest,
        });
        setJWT(platform, jwtToken);
        return jwtToken;
      } finally {
        setPendingItem(undefined);
      }
    },
  );

  return {
    isPending: !!pendingItem,
    pendingItem,
    jwtMap,
    getJWT,
    signInWithEVM,
    signInWithSocial,
  };
};
