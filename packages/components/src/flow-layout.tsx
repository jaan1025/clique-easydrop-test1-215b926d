'use client';

import type { ReactNode } from 'react';
import { Stepper, type StepperStep } from './stepper';

export interface FlowLayoutProps {
  steps: readonly StepperStep[];
  currentStep: number;
  children: ReactNode;
}

export const FlowLayout = ({
  steps,
  currentStep,
  children,
}: FlowLayoutProps) => (
  <div className="container stack w-full max-w-[618px] gap-3 py-8">
    <div className="divide-y rounded-2xl border bg-card">
      <div className="stack p-6">
        <Stepper steps={steps} currentStep={currentStep} />
      </div>
      <div className="stack p-6">{children}</div>
    </div>
  </div>
);
