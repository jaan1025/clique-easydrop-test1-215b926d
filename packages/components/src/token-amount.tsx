'use client';

import { toLocaleString } from '@airdrop/shared/utils';
import { isString } from 'es-toolkit/predicate';
import React from 'react';
import {
  TokenValue,
  type TokenValueProps,
  type TokenValueRenderArgs,
} from './token-value';

export interface TokenAmountProps {
  label: string;
  amount: TokenValueProps['value'];
  decimals: TokenValueProps['decimals'];
  symbol?: string;
  tokenImage?: string | React.ReactNode;
  details?: {
    title: string;
    value: number;
  }[];
  valueRender?: (args: TokenValueRenderArgs) => React.ReactNode;
  skeletonClassName?: string;
}

export const TokenAmount = (props: TokenAmountProps) => {
  const {
    label,
    amount,
    decimals,
    symbol,
    tokenImage = '/images/token.png',
    details,
    valueRender,
    skeletonClassName,
  } = props;

  return (
    <div className="stack gap-3">
      <div className="rounded-xl border px-4 py-3">
        <div className="flex min-h-10 items-center justify-between gap-2">
          <p className="opacity-60">{label}</p>
          <div className="flex-1 text-end text-xl font-bold">
            <TokenValue
              value={amount}
              decimals={decimals}
              symbol={symbol}
              render={valueRender}
              skeletonClassName={skeletonClassName}
            />
          </div>
          {tokenImage ? (
            isString(tokenImage) ? (
              <div className="relative size-8">
                <img
                  src={tokenImage}
                  alt={symbol ?? 'Token'}
                  className="absolute inset-0 size-full object-contain"
                />
              </div>
            ) : (
              tokenImage
            )
          ) : null}
        </div>
      </div>

      {details?.length ? (
        <div className="rounded-xl bg-white/5 px-4 py-2">
          <div className="flex flex-col gap-2 divide-y">
            {details.map(detail => (
              <div
                key={detail.title}
                className="flex items-center justify-between gap-2 py-2"
              >
                <p className="opacity-60">{detail.title}</p>
                <p>{toLocaleString(detail.value)}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
};
