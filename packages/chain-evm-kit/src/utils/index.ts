// Curated `/utils` barrel: chain-free-ish low-level EVM LEAF helpers. Every
// re-export here originates in a local `./` utils file (`./address`, `./rpc`).
//
// The wallet-aware pipeline (walletTx / detectEvmWalletKind / signMessage +
// handle types) lives behind the `./wallets` door; the low-level tx primitives
// (waitForTransactionReceipt / getTransactionExplorerLink) behind
// `./transaction`; the error formatters (catchRevert / formatError /
// toUserError / GENERIC_ERROR_ABIS / ErrorAbis) behind `./errors`.
export { isSmartContractAccount } from './address';
export {
  validateRpc,
  classifyRpcError,
  type RpcValidationResult,
  type RpcFailureReason,
} from './rpc';
