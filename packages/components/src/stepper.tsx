import React from 'react';
import { cn } from '@airdrop/ui/utils';
import { CheckIcon } from 'lucide-react';

export interface StepperStep {
  id: string | number;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface StepperProps {
  steps: readonly StepperStep[];
  currentStep: number;
  className?: string;
  variant?: 'default' | 'minimal';
  orientation?: 'horizontal' | 'vertical';
  onStepClick?: (step: number) => void;
  renderStepIcon?: (
    step: StepperStep,
    index: number,
    isActive: boolean,
    isCompleted: boolean,
  ) => React.ReactNode;
}

const HalfConnector = ({
  isActive,
  isCompleted,
  position,
  isVisible = true,
}: {
  isActive: boolean;
  isCompleted: boolean;
  position: 'left' | 'right';
  isVisible?: boolean;
}) => {
  return (
    <div className="relative flex-1">
      <div
        className={cn(
          'absolute top-1/2 h-1 w-full -translate-y-1/2',
          position === 'left'
            ? 'right-0 rounded-l-none rounded-r-sm'
            : 'left-0 rounded-l-sm rounded-r-none',
          isVisible ? 'visible' : 'hidden',
          isCompleted || (isActive && position === 'left')
            ? 'bg-primary'
            : 'bg-border',
        )}
      />
    </div>
  );
};

export const Stepper = ({
  steps,
  currentStep,
  className,
  variant = 'default',
  orientation = 'horizontal',
  onStepClick,
  renderStepIcon,
}: StepperProps) => {
  const lastStep = steps.length - 1;
  const isStepCompleted = (index: number) =>
    index < currentStep || currentStep === lastStep;
  const isStepActive = (index: number) => index === currentStep;

  const defaultRenderStepIcon = (
    step: StepperStep,
    index: number,
    isActive: boolean,
    isCompleted: boolean,
  ) => {
    if (isCompleted) {
      return (
        <div className="flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground sm:size-12">
          <CheckIcon className="size-4 sm:size-6" />
        </div>
      );
    }

    return (
      <div
        className={cn(
          'flex size-8 items-center justify-center rounded-full border text-base sm:size-12 sm:text-lg',
          isActive
            ? 'border-primary bg-primary text-primary-foreground'
            : 'bg-transparent text-muted-foreground',
        )}
      >
        {index + 1}
      </div>
    );
  };

  if (orientation === 'horizontal') {
    return (
      <div className={cn('flex w-full items-start justify-center', className)}>
        {steps.map((step, index) => {
          const isCompleted = isStepCompleted(index);
          const isActive = isStepActive(index);
          const isFirst = index === 0;
          const isLast = index === steps.length - 1;

          return (
            <div
              key={step.id}
              className={cn(
                'z-10 flex w-full max-w-32 min-w-0 flex-1 basis-0 flex-col items-center',
                !step.disabled && onStepClick && 'cursor-pointer',
                step.disabled && 'opacity-50',
              )}
              onClick={() => {
                if (!step.disabled && onStepClick) {
                  onStepClick(index);
                }
              }}
            >
              {/* Icon */}
              <div className="flex w-full items-center justify-center gap-3">
                {/* Left half connector */}
                <HalfConnector
                  isActive={isActive}
                  isCompleted={isCompleted}
                  position="left"
                  isVisible={!isFirst}
                />
                {(renderStepIcon || defaultRenderStepIcon)(
                  step,
                  index,
                  isActive,
                  isCompleted,
                )}
                {/* Right half connector */}
                <HalfConnector
                  isActive={isActive}
                  isCompleted={isCompleted}
                  position="right"
                  isVisible={!isLast}
                />
              </div>

              {/* Title and Description */}
              {variant === 'default' && (
                <div className="mt-4 flex flex-col items-center text-center">
                  <span
                    className={cn(
                      'px-2 text-center text-sm',
                      isActive ? 'text-foreground' : 'text-muted-foreground',
                    )}
                  >
                    {step.title}
                  </span>
                  {step.description && (
                    <span className="text-xs text-muted-foreground">
                      {step.description}
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  // Vertical orientation
  return (
    <div className={cn('flex flex-col', className)}>
      {steps.map((step, index) => {
        const isCompleted = isStepCompleted(index);
        const isActive = isStepActive(index);
        const isLast = index === steps.length - 1;

        return (
          <div key={step.id} className="flex">
            <div className="flex flex-col items-center">
              {/* Step */}
              <div
                className={cn(
                  'z-10 flex items-center gap-4',
                  !step.disabled && onStepClick && 'cursor-pointer',
                  step.disabled && 'opacity-50',
                )}
                onClick={() => {
                  if (!step.disabled && onStepClick) {
                    onStepClick(index);
                  }
                }}
              >
                {/* Icon */}
                {(renderStepIcon || defaultRenderStepIcon)(
                  step,
                  index,
                  isActive,
                  isCompleted,
                )}

                {/* Title and Description */}
                {variant === 'default' && (
                  <div className="flex flex-col gap-0.5">
                    <span
                      className={cn(
                        'font-medium',
                        isActive || isCompleted
                          ? 'text-foreground'
                          : 'text-muted-foreground',
                      )}
                    >
                      {step.title}
                    </span>
                    {step.description && (
                      <span className="text-xs text-muted-foreground">
                        {step.description}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Connector for vertical layout */}
              {!isLast && (
                <div className="my-2 h-6 w-0.5">
                  <div
                    className={cn(
                      'h-full w-full rounded-full',
                      isCompleted ? 'bg-primary' : 'bg-border',
                    )}
                  />
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
