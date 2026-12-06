import { acsAppId, acsDeployment } from '@airdrop/shared/env';
import { useDeployment } from '@airdrop/acs-client/react';

/** The claim site selects its ACS resources from environment configuration. */
export const useAirdropInfo = () => {
  const deploymentQuery = useDeployment({
    appId: acsAppId,
    name: acsDeployment,
  });
  return { acsAppId, acsDeployment, deploymentQuery };
};
