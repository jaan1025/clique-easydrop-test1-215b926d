// Distributor STRATEGY family — the cross-strategy `claim.extra` byte pipeline
// lives at this root (the per-hook encoders, the `consumed` predictors, and
// the extra-blob assemblers all dispatch across every HookType, so they are
// shared, not per-strategy — mirrors the Solana arm's `strategies/` layout).
// Per-strategy assets live under `./penalty`, `./lock`,
// `./transfer`, `./transfer-with-cap`, `./transfer-or-coin-flip`.
// `[golden]` — the ACS-signed `extra` and the on-chain-verified `extra` MUST
// stay byte-identical (co-signature fails otherwise); these encoders are
// pinned by golden tests.
export {
  buildEvmClaimExtra,
  resolveHookType,
  type HookType,
  type HookContracts,
} from './claim-extra';
export {
  HOOK_STRATEGY_ENCODERS,
  type HookStrategyEncoder,
} from './hook-encoders';
export {
  HOOK_CONSUMED_RESOLVERS,
  resolveHookConsumed,
  type HookConsumedResolver,
  type HookConsumedContext,
} from './hook-consumed';
// The claim-flow preparers (`prepareEvmDistributorClaim`,
// `prepareEvmForcedTransferClaim`) live with the claim write in
// `../functions/claim` — they orchestrate around these frozen encoders rather
// than being encoders themselves.
