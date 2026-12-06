import { QueryCache, QueryClient, MutationCache } from '@tanstack/react-query';

export type ErrorHandler = (error: unknown) => void;

export interface CreateQueryClientOptions {
  onError?: ErrorHandler;
}

export function createQueryClient(options: CreateQueryClientOptions = {}) {
  const { onError } = options;
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: 2,
        staleTime: 1000 * 20,
      },
    },

    // https://tanstack.com/query/latest/docs/framework/react/guides/migrating-to-v5#callbacks-on-usequery-and-queryobserver-have-been-removed
    // https://github.com/TanStack/query/discussions/5279
    // https://tkdodo.eu/blog/breaking-react-querys-api-on-purpose
    queryCache: new QueryCache({
      onError: (error, query) => {
        console.error('Query error from react-query::', error);

        if (query.meta?.ignoreError) {
          console.error('Ignored query error from react-query::', error);
          return;
        }

        // Check for viem errors
        if (/viem/.test(String(error))) {
          console.error('Query error from viem::', error);
          return;
        }

        if (onError) {
          onError(query.meta?.errorMessage ?? error);
        }
      },
    }),

    mutationCache: new MutationCache({
      onError: (error, _v, _c, mutation) => {
        console.error('Mutation error from react-query::', error);

        if (onError && mutation.meta?.errorMessage) {
          onError(mutation.meta.errorMessage);
        }
      },
    }),
  });
}
