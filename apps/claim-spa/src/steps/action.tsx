import { LoadingButton, StepContainer, TokenAmount } from '@airdrop/components';
import { EligibleIcon } from '@airdrop/icons';
import React from 'react';
import { useAccount } from 'wagmi';
import { toastError, toastSuccess } from '@/lib/toast';
import {
  useGetTransactionExplorerLink,
  useTokenInfo,
} from '@airdrop/chain-evm-kit/react';
import { useToken } from '@airdrop/airdrop-evm/react';
import { airdropEvmKeys } from '@airdrop/airdrop-evm/keys';
import { useQueryClient } from '@tanstack/react-query';
import { tokenSymbol } from '@/configs';
import { useClaim } from '@/evm/use-claim';
import { useClaimTarget } from '@/evm/use-claim-target';
import { useStep } from './flow-steps';

export const Action = () => {
  const { goToStep } = useStep();
  const { address } = useAccount();

  const {
    acsAppId,
    acsDeployment,
    chainId,
    distributor,
    handlerQuery,
    allocationQuery,
  } = useClaimTarget({ address });
  const addressHandler = handlerQuery.data?.addressHandler;
  const targetBatch = allocationQuery.data?.batch;
  const allocation = allocationQuery.data?.allocation?.allocation;

  const queryClient = useQueryClient();
  const { getTransactionExplorerLink } = useGetTransactionExplorerLink({
    chainId,
  });
  const claimMutation = useClaim({
    acsAppId,
    acsDeployment,
    batch: targetBatch,
    addressHandler,
    walletSet: handlerQuery.data?.walletSet,
    chainId,
    distributor,
  });

  const distributorTokenQuery = useToken({
    chainId,
    distributor,
  });
  const tokenMetadataQuery = useTokenInfo({
    chainId,
    token: distributorTokenQuery.data,
  });

  const handleClaim = async () => {
    try {
      const receipt = await claimMutation.mutateAsync();
      await queryClient.invalidateQueries({
        queryKey: airdropEvmKeys.allConsumption(),
      });
      const explorerLink = receipt?.transactionHash
        ? getTransactionExplorerLink(receipt.transactionHash)
        : undefined;
      toastSuccess(
        explorerLink
          ? `Claimed successfully. [View transaction](${explorerLink})`
          : 'Claimed successfully.',
      );

      goToStep('complete');
    } catch (error: unknown) {
      toastError(error);
    }
  };

  return (
    <StepContainer
      logo={<EligibleIcon className="size-16" />}
      title={`You're Eligible!`}
      description="You are eligible for the airdrop!"
    >
      <div className="stack gap-6">
        <TokenAmount
          label="Your allocation:"
          amount={allocation ?? '0'}
          decimals={tokenMetadataQuery.data?.decimals}
          symbol={tokenSymbol}
        />

        <LoadingButton
          loading={claimMutation.isPending}
          disabled={
            !allocation || handlerQuery.isPending || handlerQuery.isError
          }
          className="w-full"
          onClick={handleClaim}
        >
          Claim Now
        </LoadingButton>
      </div>
    </StepContainer>
  );
};
