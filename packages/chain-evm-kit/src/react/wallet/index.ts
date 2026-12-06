// Wallet sub-barrel (internal) — the headless connect/disconnect/preflight
// surface. Exports hooks + their Use*Parameters/Result/Options types only.
export {
  useEnsureWalletConnected,
  type EnsureWalletConnectedResult,
  type EnsureWalletConnectedOptions,
  type UseEnsureWalletConnectedResult,
} from './use-ensure-wallet-connected';
export { useEnsureChainSwitched } from './use-ensure-chain-switched';
export {
  usePreflight,
  type UsePreflightOptions,
  type UsePreflightResult,
} from './use-preflight';
export { useWatchDisconnect } from './use-watch-disconnect';
