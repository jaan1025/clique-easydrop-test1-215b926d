import { useAllocationsByAddress } from '@airdrop/acs-client/react';
import { acsTargetBatch } from '@airdrop/shared/env';
import { useDynamicRecipient } from '@airdrop/airdrop-evm/react';
import { useAirdropInfo } from '../acs/use-airdrop-info';
import { useAllocationHandler } from './use-allocation-handler';

export const useClaimTarget = ({
  address,
}: {
  address: string | undefined;
}) => {
  const { acsAppId, acsDeployment, deploymentQuery } = useAirdropInfo();
  const distributor = deploymentQuery.data?.roles.contract as
    `0x${string}` | undefined;
  const chainId = Number(deploymentQuery.data?.chainId || 0);
  const dynamicRecipientQuery = useDynamicRecipient({ chainId, distributor });
  const handlerQuery = useAllocationHandler({
    appId: acsAppId,
    address,
    dynamicRecipient: dynamicRecipientQuery.data,
  });
  const addressHandler = handlerQuery.data?.addressHandler;
  const allocationQuery = useAllocationsByAddress({
    appId: acsAppId,
    deploymentId: acsDeployment,
    address: addressHandler,
    isBoundAddress: false,
    query: {
      select: data => {
        const batch = acsTargetBatch || data.batches.at(-1);
        return { batch, allocation: batch ? data.byBatch[batch] : undefined };
      },
    },
  });

  return {
    acsAppId,
    acsDeployment,
    chainId,
    distributor,
    deploymentQuery,
    dynamicRecipientQuery,
    handlerQuery,
    allocationQuery,
  };
};
