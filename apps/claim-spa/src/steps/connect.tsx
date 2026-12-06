import React from 'react';
import { useAccount, useConfig } from 'wagmi';
import { getAccount } from 'wagmi/actions';
import { useMutation } from '@tanstack/react-query';
import { useEnsureChainSwitched } from '@airdrop/chain-evm-kit/react';
import { useConsumption, useMerkleRoot } from '@airdrop/airdrop-evm/react';
import { toBigInt } from '@airdrop/shared/utils';
import { toastError } from '@/lib/toast';
import { LoadingButton, StepContainer } from '@airdrop/components';
import { ConnectEVM } from '@/components/connect-evm';
import { useClaimTarget } from '@/evm/use-claim-target';
import { useStep } from './flow-steps';

export const Connect = () => {
  const { goToStep } = useStep();
  const { address } = useAccount();
  const config = useConfig();
  const { ensureChainSwitched } = useEnsureChainSwitched();

  const {
    acsAppId,
    acsDeployment,
    chainId,
    distributor,
    deploymentQuery,
    dynamicRecipientQuery,
    handlerQuery,
    allocationQuery,
  } = useClaimTarget({ address });
  const dynamicRecipient = dynamicRecipientQuery.data;
  const targetBatch = allocationQuery.data?.batch;
  const allocation = allocationQuery.data?.allocation;

  const merkleRootQuery = useMerkleRoot({
    appId: acsAppId,
    deployment: acsDeployment,
    batch: targetBatch,
    chainId,
    handler: allocation?.addressHandler,
    dynamicRecipient,
  });
  const consumptionQuery = useConsumption({
    appId: acsAppId,
    deployment: acsDeployment,
    batch: targetBatch,
    chainId,
    handler: allocation?.addressHandler,
    dynamicRecipient,
    distributor,
    merkleRoot: merkleRootQuery.data ?? undefined,
  });

  const error =
    deploymentQuery.error ??
    dynamicRecipientQuery.error ??
    handlerQuery.error ??
    allocationQuery.error ??
    merkleRootQuery.error ??
    consumptionQuery.error;
  const isLoading =
    !!address &&
    !error &&
    (deploymentQuery.isPending ||
      dynamicRecipientQuery.isPending ||
      handlerQuery.isPending ||
      allocationQuery.isPending ||
      (allocation !== undefined && consumptionQuery.isPending));
  // Partial claims stay eligible until the whole allocation is consumed.
  const consumed = consumptionQuery.data?.consumed;
  const isFullyClaimed =
    allocation?.allocation !== undefined &&
    consumed !== undefined &&
    consumed >= toBigInt(allocation.allocation);

  const next = useMutation({
    mutationFn: async () => {
      if (error) throw error;
      if (dynamicRecipient === undefined) {
        throw new Error('Wait for the claim configuration to load.');
      }
      await ensureChainSwitched(chainId);
      if (
        getAccount(config).address?.toLowerCase() !== address?.toLowerCase()
      ) {
        throw new Error(
          'The connected wallet changed. Check eligibility again.',
        );
      }
      return isFullyClaimed ? 'complete' : 'eligibility';
    },
    onSuccess: goToStep,
    onError: error => toastError(error),
  });
  const isDisabled = !address || isLoading || next.isPending;

  return (
    <StepContainer
      title="Connect Wallet"
      description="Connect your wallet to check your eligibility for rewards."
    >
      <div className="stack gap-6">
        <ConnectEVM />

        <LoadingButton
          loading={isLoading || next.isPending}
          disabled={isDisabled}
          className="w-full"
          onClick={() => next.mutate()}
        >
          Next
        </LoadingButton>
      </div>
    </StepContainer>
  );
};
