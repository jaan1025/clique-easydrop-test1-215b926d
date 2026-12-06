import type { DeploymentScope } from '../model';
// Shared claim-payload base types (M5 fix): one core type the overlapping
// `getClaimData` / `paymasterClaim` param bags extend, so the EVM-relay-only
// constraint is visible at the type level instead of in prose. Pure types.
import type { WalletSet } from '../model';

/** Fields common to every claim request. */
export interface ClaimDataBase extends DeploymentScope {
  /** Batch id. */
  batch: string;
  /** Strategy-encoded extra bytes (chain-specific encoding; built by chain SDKs). */
  extra: string;
}

/** Input to the co-sign read `POST /claim`. */
export interface GetClaimDataParams extends ClaimDataBase {
  /** Original allocation handler; case-sensitive even when it looks like a wallet address. */
  addressHandler: string;
  /** User ToS signature. */
  sig: string;
  /** Wallet set context. */
  walletSet?: WalletSet;
  /** Whether the claim is being deferred. */
  isDeferring?: boolean;
}

/**
 * Input to the QUOTE mode of `POST /claim` — `GetClaimDataParams` minus the
 * `extra` bytes (their absence is what makes the backend skip signing) and the
 * defer flag. The ToS `sig` stays: the backend verifies it before quoting.
 */
export type QuoteClaimDataParams = Omit<
  GetClaimDataParams,
  'extra' | 'isDeferring'
>;

/**
 * Input to the EVM-only relayed claim `POST /relay/claim`. The EVM-only-ness is
 * structural: `onBehalfOf` (an EVM concept, no Solana analogue) is required here
 * only.
 */
export interface PaymasterClaimParams extends ClaimDataBase {
  /** Merkle proof. */
  proof: string[];
  /** Claim co-signature. */
  signature: string;
  /** Claim amount. */
  amount: string;
  /** Already-released amount. */
  released: string;
  /** Beneficiary address (EVM `onBehalfOf` semantics). */
  onBehalfOf: string;
  /** Handler/strategy. */
  handler: string;
  /** Authority address. */
  authority?: string;
}
