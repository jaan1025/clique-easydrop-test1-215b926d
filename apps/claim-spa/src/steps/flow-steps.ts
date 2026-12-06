import { createContext, useContext } from 'react';

export const claimSteps = [
  { id: 'connect', title: 'Connect Wallet' },
  { id: 'eligibility', title: 'Check Eligibility' },
  { id: 'action', title: 'Claim Tokens' },
  { id: 'complete', title: 'Claim Success' },
] as const;

export type ClaimStep = (typeof claimSteps)[number]['id'];

interface ClaimStepState {
  step: ClaimStep;
  goToStep: (step: ClaimStep) => void;
}

export const ClaimStepContext = createContext<ClaimStepState | null>(null);

export function useStep() {
  const state = useContext(ClaimStepContext);
  if (!state) {
    throw new Error('useStep must be used within ClaimStepContext');
  }
  return state;
}
