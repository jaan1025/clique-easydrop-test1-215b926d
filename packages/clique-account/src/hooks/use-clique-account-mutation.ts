import { updateAccountInfo } from '../apis';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { cliqueAccountKeys } from '../query-keys';

export const useCliqueAccountMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: Parameters<typeof updateAccountInfo>[0]) => {
      return updateAccountInfo(params);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: cliqueAccountKeys.all(),
      });
    },
  });
};
