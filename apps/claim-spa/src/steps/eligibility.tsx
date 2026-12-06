import { StepContainer } from '@airdrop/components';
import { useLayoutEffect } from 'react';
import { useAccount } from 'wagmi';
import { NotEligibleIcon } from '@airdrop/icons';
import { Button } from '@airdrop/ui/button';
import { projectName, socialLinks } from '@/configs';
import { useClaimTarget } from '@/evm/use-claim-target';
import { useStep } from './flow-steps';

export const Eligibility = () => {
  const { goToStep } = useStep();
  const { address } = useAccount();
  const { allocationQuery } = useClaimTarget({ address });
  const allocation = allocationQuery.data?.allocation;
  const isEligible = !!allocation?.allocation;

  useLayoutEffect(() => {
    if (isEligible) goToStep('action');
  }, [isEligible, goToStep]);

  if (isEligible) return null;

  const xLink = socialLinks.x;
  return (
    <StepContainer
      logo={<NotEligibleIcon className="size-16" />}
      title="Unfortunately"
      description="You have not qualified for an airdrop."
    >
      <div className="grid gap-6 sm:grid-cols-2">
        <Button
          className="w-full"
          variant="outline"
          onClick={() => goToStep('connect')}
        >
          Back
        </Button>
        <a href={xLink || ''} target="_blank" rel="noreferrer">
          <Button className="w-full">Follow {projectName} on X</Button>
        </a>
      </div>
    </StepContainer>
  );
};
