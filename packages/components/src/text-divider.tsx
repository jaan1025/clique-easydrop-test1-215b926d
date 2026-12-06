import React from 'react';
import { cn } from '@airdrop/ui/utils';

export interface TextDividerProps {
  children: React.ReactNode;
  className?: string;
}

export const TextDivider = (props: TextDividerProps) => {
  const { children, className } = props;
  return (
    <div className={cn('flex items-center justify-center', className)}>
      <div className="h-[1px] flex-1 bg-border" />
      {children}
      <div className="h-[1px] flex-1 bg-border" />
    </div>
  );
};
