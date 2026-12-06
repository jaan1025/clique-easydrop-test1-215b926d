'use client';

import { bigIntToDisplayNumber, toLocaleString } from '@airdrop/shared/utils';
import { Skeleton } from '@airdrop/ui/skeleton';
import React from 'react';

export interface TokenValueRenderArgs {
  value: string;
  decimals: number;
  symbol?: string;
}

export interface TokenValueProps {
  value: bigint | string | number | undefined;
  decimals: number | undefined;
  symbol?: string;
  render?: (args: TokenValueRenderArgs) => React.ReactNode;
  skeletonClassName?: string;
}

export const TokenValue = (props: TokenValueProps) => {
  const { value, decimals, symbol, render, skeletonClassName } = props;

  if (value === undefined || decimals === undefined) {
    return (
      <Skeleton className={skeletonClassName ?? 'inline-block h-6 w-24'} />
    );
  }

  const raw = BigInt(typeof value === 'number' ? Math.trunc(value) : value);
  const formatted = toLocaleString(bigIntToDisplayNumber(raw, decimals));

  if (render) {
    return <>{render({ value: formatted, decimals, symbol })}</>;
  }

  return (
    <span>
      {formatted}
      {symbol ? ` $${symbol}` : ''}
    </span>
  );
};
