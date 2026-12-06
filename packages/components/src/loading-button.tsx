import React from 'react';
import { Button } from '@airdrop/ui/button';
import { cn } from '@airdrop/ui/utils';
import { PetalLoader } from './petal-loader';

type ButtonProps = React.ComponentProps<typeof Button>;

export interface LoadingButtonProps extends ButtonProps {
  loading?: boolean;
  children: React.ReactNode;
}

export const LoadingButton = (props: LoadingButtonProps) => {
  const { loading, disabled, children, className, ...rest } = props;
  return (
    <Button
      disabled={disabled || loading}
      className={cn('[&_svg]:size-6', className)}
      {...rest}
    >
      {children}
      {loading ? <PetalLoader className="size-4" /> : null}
    </Button>
  );
};
