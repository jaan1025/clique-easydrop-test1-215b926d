import { FlowLayout } from '@airdrop/components';
import { useState, type ComponentType } from 'react';
import { useAccount } from 'wagmi';
import { Connect } from '@/steps/connect';
import { Eligibility } from '@/steps/eligibility';
import { Action } from '@/steps/action';
import { Complete } from '@/steps/complete';
import { useAirdropInfo } from '@/acs/use-airdrop-info';
import { getSupportedEvmChain } from '@/evm/chains';
import {
  claimSteps,
  type ClaimStep,
  ClaimStepContext,
} from '@/steps/flow-steps';

const stepComponents: Record<ClaimStep, ComponentType> = {
  connect: Connect,
  eligibility: Eligibility,
  action: Action,
  complete: Complete,
};

export function FlowScreen() {
  const { address } = useAccount();
  const { deploymentQuery } = useAirdropInfo();
  const chainId = deploymentQuery.data?.chainId;

  // The deployment must use a chain supported by this app.
  if (chainId && !getSupportedEvmChain(chainId)) {
    return (
      <div className="flex h-screen items-center justify-center">
        Chain not configured.
      </div>
    );
  }

  return <ClaimFlow key={address?.toLowerCase() ?? 'disconnected'} />;
}

function ClaimFlow() {
  const [step, setStep] = useState<ClaimStep>('connect');
  const Step = stepComponents[step];
  const currentStep = claimSteps.findIndex(({ id }) => id === step);
  return (
    <FlowLayout steps={claimSteps} currentStep={currentStep}>
      <ClaimStepContext value={{ step, goToStep: setStep }}>
        <Step />
      </ClaimStepContext>
    </FlowLayout>
  );
}
