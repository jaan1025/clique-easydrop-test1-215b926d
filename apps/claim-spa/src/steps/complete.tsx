import React from 'react';
import { useAccount } from 'wagmi';
import { EligibleIcon } from '@airdrop/icons';
import { StepContainer, TokenAmount } from '@airdrop/components';
import { tokenSymbol } from '@/configs';
import { bigIntToDisplayNumber, toLocaleString } from '@airdrop/shared/utils';
import { useTokenInfo } from '@airdrop/chain-evm-kit/react';
import {
  useConsumption,
  useMerkleRoot,
  useToken,
} from '@airdrop/airdrop-evm/react';
import { useClaimTarget } from '@/evm/use-claim-target';

export const Complete = () => {
  const { address } = useAccount();

  const {
    acsAppId,
    acsDeployment,
    chainId,
    distributor,
    dynamicRecipientQuery,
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

  const distributorTokenQuery = useToken({
    chainId,
    distributor,
  });
  const tokenMetadataQuery = useTokenInfo({
    chainId,
    token: distributorTokenQuery.data,
  });
  const decimals = tokenMetadataQuery.data?.decimals;

  const claimedAmount = consumptionQuery.data?.consumed;
  // `consumed` can still be the stale pre-claim 0n right after a claim (cache
  // invalidation in flight, or a lagging public RPC node) — suppress the
  // "0 TOKEN" flash and let the amount appear once the refetch lands.
  const claimedDisplay =
    decimals !== undefined && claimedAmount !== undefined && claimedAmount > 0n
      ? `${toLocaleString(bigIntToDisplayNumber(claimedAmount, decimals))} ${tokenSymbol} `
      : '';

  return (
    <StepContainer
      logo={<EligibleIcon className="size-16" />}
      title={`${claimedDisplay}Claim Success!`}
      description={`Congratulations, You have claimed your ${tokenSymbol}!`}
    >
      <div className="stack gap-6">
        <TokenAmount
          label="Your allocation:"
          amount={allocation?.allocation ?? '0'}
          decimals={decimals}
          symbol={tokenSymbol}
        />
      </div>
    </StepContainer>
  );
};
