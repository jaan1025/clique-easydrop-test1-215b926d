import { useMutation } from '@tanstack/react-query';
import { type Address, type Hash } from 'viem';
import { useConfig, usePublicClient } from 'wagmi';
import { getWalletClient } from 'wagmi/actions';
import {
  confirmTransaction,
  distributorClaim,
  getConsumption,
  getConfigurationIds,
  getDynamicRecipient,
  getStrategies,
  prepareEvmDistributorClaim,
  resolveHookType,
  type HookContracts,
} from '@airdrop/airdrop-evm/contracts';
import { useEnsureChainSwitched } from '@airdrop/chain-evm-kit/react';
import { useEnsureToSSigned } from './use-ensure-tos-signed';
import {
  useDeployment,
  usePublicClient as useAcsPublicClient,
} from '@airdrop/acs-client/react';
import {
  getClaimData,
  getAllocation,
  quoteClaimData,
} from '@airdrop/acs-client/actions';
import type { WalletSet } from '@airdrop/acs-client/model';
import {
  computeMerkleRootFromHash,
  deriveHandlerHash,
  resolvePartialClaimable,
} from '@airdrop/airdrop-base/distributor';
import { toBigInt } from '@airdrop/shared/utils';

export interface UseClaimOptions {
  acsAppId: string;
  acsDeployment: string;
  batch: string | undefined;
  addressHandler: string | undefined;
  walletSet?: WalletSet;
  chainId: number;
  distributor: Address | undefined;
}

/**
 * The app's EVM distributor claim engine (self-sign), composed from the ported
 * doors — mirrors the products portal's released-driven flow
 * (`useDistributorClaimPortalEvm`): chain-switch → fresh post-switch wallet
 * client → ToS self-sign (BEFORE the allocation fetch — legacy ordering) →
 * allocation/proof → quote `released` + read on-chain `consumed` → size the
 * claim to `released − consumed` with the pre-signature guards → build `_extra`
 * via the FROZEN `prepareEvmDistributorClaim` → ACS co-sign (drift-checked
 * against the quote) → on-chain `claim` → receipt.
 */
export const useClaim = (options: UseClaimOptions) => {
  const {
    acsAppId,
    acsDeployment,
    batch,
    addressHandler,
    walletSet,
    chainId,
    distributor,
  } = options;

  const acsClient = useAcsPublicClient();
  const config = useConfig();
  const publicClient = usePublicClient({ chainId });

  const { ensureChainSwitched } = useEnsureChainSwitched({ chainId });
  const { ensureToSSigned } = useEnsureToSSigned({
    appId: acsAppId,
    deploymentId: acsDeployment,
    chainId,
  });

  // Hook-contract address book from the deployment roles (products idiom) so
  // `resolveHookType` serializes `_extra` correctly — a missing book mis-encodes
  // hook strategies as plain transfers and the co-signature check reverts.
  // Resolved by the same query as `distributor`, so whenever the distributor
  // guard below passes the roles are present too.
  const deploymentQuery = useDeployment({
    appId: acsAppId,
    name: acsDeployment,
  });
  const roles = deploymentQuery.data?.roles;
  const hookContracts: HookContracts = {
    lock: roles?.lockHook as Address | undefined,
    linearPenalty: roles?.linearPenaltyHook as Address | undefined,
    transferOrCoinFlip: roles?.transferOrCoinFlipHook as Address | undefined,
    transferWithCap: roles?.transferWithCapHook as Address | undefined,
  };

  return useMutation({
    mutationFn: async () => {
      if (!publicClient) {
        throw new Error('Public client is required');
      }
      if (!batch) {
        throw new Error('Batch is required');
      }
      if (!distributor) {
        throw new Error('Distributor is required');
      }
      if (!addressHandler) throw new Error('Allocation handler is required');

      const dynamicRecipient = await getDynamicRecipient(publicClient, {
        distributor,
      });

      await ensureChainSwitched();
      // Chain just switched: resolve a FRESH post-switch wallet client (a
      // render-captured client is stale right after a mid-flow switch).
      const walletClient = await getWalletClient(config, { chainId });
      const account = walletClient.account?.address;
      if (!account) {
        throw new Error('Address is required');
      }

      // ToS self-signs BEFORE fetching the allocation (legacy ordering).
      const tosSignature = await ensureToSSigned();

      const allocationData = await getAllocation(acsClient, {
        appId: acsAppId,
        batch,
        addressHandler,
        deploymentId: acsDeployment,
        sig: tosSignature,
      });
      const allocation = allocationData?.allocation;
      const proof = allocationData?.extra?.proof as Hash[] | undefined;
      if (!allocation) {
        throw new Error('Invalid allocation value');
      }
      // A single-leaf Merkle tree has a valid empty proof.
      if (!proof) {
        throw new Error('Proof is required');
      }

      const allocationAmount = toBigInt(allocation);
      const handlerHash = deriveHandlerHash(addressHandler, dynamicRecipient);
      const root = computeMerkleRootFromHash('evm', {
        proof,
        handlerHash,
        amount: allocationAmount,
      }) as Hash;
      const configurations = await getConfigurationIds(publicClient, {
        distributor,
        root,
      });
      if (configurations.length === 0) {
        throw new Error(
          'This allocation proof has no enabled on-chain batch configuration.',
        );
      }

      // RELEASED-DRIVEN sizing (the contract delivers `released − consumed`):
      // quote the release cap (ToS sig already in hand) + read the on-chain
      // consumption ledger, then guard BEFORE the co-sign. For a full-release
      // org this resolves to `claimable == amount`.
      const [{ released: releasedRaw }, consumption] = await Promise.all([
        quoteClaimData(acsClient, {
          appId: acsAppId,
          batch,
          addressHandler,
          walletSet,
          sig: tosSignature,
          deploymentId: acsDeployment,
        }),
        getConsumption(publicClient, { distributor, root, handlerHash }),
      ]);
      const verdict = resolvePartialClaimable({
        allocation: allocationAmount,
        released: toBigInt(releasedRaw),
        consumed: consumption?.consumed ?? 0n,
      });
      switch (verdict.kind) {
        case 'nothing-released':
          throw new Error(
            'Nothing is claimable right now — the release provider has not released any amount for this allocation.',
          );
        case 'exhausted':
          throw new Error(
            'Already claimed up to the currently released amount.',
          );
        case 'over-released':
          throw new Error(
            `Release provider misconfiguration: released ${verdict.released} exceeds the allocation ${verdict.allocation}.`,
          );
        case 'claimable':
          break;
      }
      // Partial × lock guard (runtime fact): a partial delivery through a lock
      // strategy would orphan the previous stream — block before any signature.
      if (verdict.partial) {
        const { strategies } = await getStrategies(publicClient, {
          distributor,
          root,
        });
        const containsLock = strategies.some(
          ({ hook }) => resolveHookType(hook, hookContracts) === 'lock',
        );
        if (containsLock) {
          throw new Error(
            'This batch uses a lock strategy; partial claim is not supported.',
          );
        }
      }

      // Build `_extra`: read the on-chain strategies for the root, predict
      // per-hook consumption, encode via the FROZEN byte producer. The emitted
      // bytes are what ACS co-signs below.
      const { extra } = await prepareEvmDistributorClaim(publicClient, {
        distributor,
        root,
        claimable: verdict.claimableNow,
        hookContracts,
      });

      // Self-claim pays the connected account; ACS validates its binding and signs that recipient.
      const claimData = await getClaimData(acsClient, {
        appId: acsAppId,
        batch,
        addressHandler,
        walletSet,
        sig: tosSignature,
        extra,
        deploymentId: acsDeployment,
      });
      const sig = claimData?.sig;
      if (!sig) {
        throw new Error('Invalid sig value');
      }
      // The co-sign re-runs the provider — its `released` must still match the
      // quote the `_extra` was sized with; a mismatched pair is a guaranteed
      // on-chain consumed-check revert.
      if (toBigInt(claimData.released) !== toBigInt(releasedRaw)) {
        throw new Error(
          'The released amount changed while signing — please re-trigger the claim.',
        );
      }

      const sendingWallet = await getWalletClient(config, { chainId });
      if (
        sendingWallet.account.address.toLowerCase() !== account.toLowerCase()
      ) {
        throw new Error(
          'The connected wallet changed. Check eligibility again.',
        );
      }
      const handle = await distributorClaim(publicClient, sendingWallet, {
        distributor,
        proof,
        signature: sig,
        amount: allocationAmount,
        released: toBigInt(claimData.released),
        handlerHash,
        onBehalfOf: account,
        extra,
      });
      return confirmTransaction(handle, { publicClient });
    },
  });
};
