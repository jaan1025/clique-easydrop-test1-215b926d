// React bindings. Factories/keys live in `./query`.
// Curated: explicit named exports, NOT `export *`. Clique contract hooks
// (distributor/lock/lockHook/penalty/cap) live in `@airdrop/airdrop-evm`'s
// own `/react` barrel.

// --- wallet / connect hooks (headless) -----------------------------------
export { EvmProvider } from './wallet/evm-provider';
export {
  useEnsureWalletConnected,
  type EnsureWalletConnectedResult,
  type EnsureWalletConnectedOptions,
  type UseEnsureWalletConnectedResult,
  useEnsureChainSwitched,
  usePreflight,
  type UsePreflightOptions,
  type UsePreflightResult,
  useWatchDisconnect,
} from './wallet';

// --- native token reads + writes -----------------------------------------
export {
  useNativeBalance,
  type EvmNativeBalance,
  type UseNativeBalanceParameters,
  useNativeTransfer,
  type UseNativeTransferParameters,
} from './token';

// --- ERC-20 token reads + writes -----------------------------------------
export {
  useTokenInfo,
  type UseTokenInfoParameters,
  useTokenSymbol,
  type UseTokenSymbolParameters,
  useTokenDecimals,
  type UseTokenDecimalsParameters,
  useTokenName,
  type UseTokenNameParameters,
  useTotalSupply,
  type UseTotalSupplyParameters,
  useTokenBalance,
  type UseTokenBalanceParameters,
  useTokenAllowance,
  type UseTokenAllowanceParameters,
  useTokenApprove,
  type UseTokenApproveParameters,
  useTokenTransfer,
  type UseTokenTransferParameters,
} from './token';

// --- cross-cutting hooks --------------------------------------------------
export { useGetTransactionExplorerLink } from './use-get-transaction-explorer-link';
export { useEvmPublicClient } from './use-evm-public-client';

export { useMessageSigner, type MessageSigner } from './use-message-signer';
