export const cliqueAccountKeys = {
  all: () => ['clique-account'] as const,
  account: (params: { jwt: string | undefined }) =>
    ['clique-account', params] as const,
};
