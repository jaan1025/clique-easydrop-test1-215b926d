import { useQuery, useQueryClient } from '@tanstack/react-query';
import { usePublicClient } from '@airdrop/acs-client/react';
import { tosQueryOptions } from '@airdrop/acs-client/query';
import { buildToSMessage } from '@airdrop/acs-client/model';
import { useMessageSigner } from '@airdrop/chain-evm-kit/react';
import { useTermsSigning } from '@airdrop/tos-signer-base';

export const useEnsureToSSigned = ({
  appId,
  deploymentId,
  chainId,
}: {
  appId: string;
  deploymentId: string;
  chainId: number;
}) => {
  const client = usePublicClient();
  const queryClient = useQueryClient();
  const query = useQuery(tosQueryOptions(client, { appId }));
  const signer = useMessageSigner({ chainId });
  const { ensureSigned } = useTermsSigning();

  const ensureToSSigned = async (params?: { skipDialog?: boolean }) => {
    if (!signer) throw new Error('Address is required');
    const document =
      query.data ??
      (await queryClient.ensureQueryData(tosQueryOptions(client, { appId })));
    if (!document) throw new Error('Terms of Service are not available');
    return ensureSigned({
      terms: {
        scope: `acs:${encodeURIComponent(appId)}:${encodeURIComponent(deploymentId)}`,
        content: document.content,
        message: buildToSMessage(document.template, {
          address: signer.account,
          tosHash: document.hash,
        }),
      },
      signer,
      skipDialog: params?.skipDialog,
    });
  };

  return { ensureToSSigned };
};
