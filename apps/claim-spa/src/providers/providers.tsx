import { useState } from 'react';
import { createAppQueryClient } from '@/lib/query-client';
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { AcsProvider } from './acs-provider';
import { EVMProvider } from './evm-provider';

export interface ProviderProps {
  children: React.ReactNode;
}

export const Providers = (props: ProviderProps) => {
  const { children } = props;
  const [queryClient] = useState(() => createAppQueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <AcsProvider>
        <EVMProvider>{children}</EVMProvider>
      </AcsProvider>
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
};
