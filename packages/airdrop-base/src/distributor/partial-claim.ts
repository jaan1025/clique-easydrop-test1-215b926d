/**
 * Verdict for one partial-claim trigger attempt, resolved from the provider's
 * cumulative release cap (`released`, quoted by `/admin/trigger_claim` without
 * `extra`) against the on-chain consumption ledger (`consumed` — the contract's
 * `claimed` misnomer). The contract delivers `released − consumed`, so
 * `claimableNow` is exactly what the claim's `_extra` must be sized to.
 */
export type PartialClaimVerdict =
  | {
      kind: 'claimable';
      /** The delta this claim delivers — the `_extra` sizing input. */
      claimableNow: bigint;
      /** True when the cap leaves a remainder (`released < allocation`). */
      partial: boolean;
    }
  /** Provider gate closed — nothing released (yet). */
  | { kind: 'nothing-released' }
  /** Consumption already reached the current release cap. */
  | { kind: 'exhausted' }
  /** Provider misconfig: cap exceeds the allocation (claim would revert). */
  | { kind: 'over-released'; released: bigint; allocation: bigint };

export function resolvePartialClaimable(params: {
  /** Full allocation in raw units (the merkle-leaf amount). */
  allocation: bigint;
  /** Provider's cumulative release cap in raw units. */
  released: bigint;
  /** On-chain consumed-to-date in raw units (0 when never claimed). */
  consumed: bigint;
}): PartialClaimVerdict {
  const { allocation, released, consumed } = params;
  if (released <= 0n) return { kind: 'nothing-released' };
  if (released > allocation) return { kind: 'over-released', released, allocation };
  if (released <= consumed) return { kind: 'exhausted' };
  return {
    kind: 'claimable',
    claimableNow: released - consumed,
    partial: released < allocation,
  };
}
