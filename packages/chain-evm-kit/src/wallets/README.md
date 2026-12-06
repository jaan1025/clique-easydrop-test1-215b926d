# `wallets/` (EVM) — the wallet-kind-aware layer

The EVM twin of the Solana kit's `wallets/` layer. Same job, per wallet kind:
*given an already-signed tx, how do we get it on chain and know it landed?* **and**
*how do we sign an off-chain message?* — behind kind-agnostic entry points:

```
walletTx.send(…)            → EvmTxHandle             (kind-tagged)
walletTx.confirm(handle)    → final on-chain receipt
walletTx.sendAndConfirm(…)  → both in one call
signMessage(…)    → EvmSignedMessage        (kind-chosen scheme)
```

**The canonical design doc — the mechanism-vs-policy split with `../signing/`, the
two-level layout rule, the per-kind contracts, and the add-a-wallet checklist —
lives at `packages/chain-solana-kit/src/wallets/README.md`.** Keep the two kits
structurally parallel and cross-reference the sibling in comments; this file only
notes what is EVM-specific.

## EVM specifics

- **Kinds: `eoa` | `safe`.** `EvmTxHandle` is a discriminated union on `kind`
  (`EvmSignedMessage` carries the kind tag but has one flat shape); exhaustiveness
  is enforced by the dispatchers (`send.ts` / `confirm.ts` / `sign-message.ts`
  via `matchUnion` / `switch` + `assertNever`) — adding a kind is a compile error
  until every arm exists.

- **`eoa/` is the trivial kind** — thin adapters over shared primitives, no
  `primitives/` folder (the worked example of "no `primitives/` until the wallet
  has real domain machinery"). Its `sign-message.ts` is the cleanest illustration:

  ```ts
  export const eoaSignMessage = async ({ message, signMessage, signal }) => {
    assertNotAborted(signal);
    const signature = await signMessage(message);       // raw off-chain personal_sign
    assertNotAborted(signal);                           // reject a post-abort resolve
    return { signature: assertNonEmptySignature(signature), kind: 'eoa' };
  };
  ```

  `assertNonEmptySignature` (the empty-`0x` echo guard — a raw personal_sign can
  never legitimately resolve empty) is homed with this arm and re-exported through
  the `../` door, since the ToS leaf's degraded raw-sign path guards with it too.

- **`safe/` is the two-level kind** — handle-level quartet at the top
  (`isSafeAccount`, `safeSend`, `safeConfirm`, `safeSignMessage`), `primitives/`
  holding the execution wait (`waitForExecution` — polls `eth_getLogs` for the
  Safe's execution events), the
  composed confirm, and the `getThreshold()` detection probe. `safeSend` keeps its
  body — its fromBlock capture + revert-decoded broadcast IS the handle assembly
  (the raw submit primitive is the shared `catchRevert`).

- **`safeSignMessage` — initiate-and-race.** A Safe signs a message by executing
  SignMessageLib, so a raw `signMessageAsync` hangs or echoes `0x`. The arm probes
  EIP-1271 once (an approval already on-chain resolves the empty `'0x'` without
  prompting), then races the wallet prompt against the on-chain approval poll: a
  real off-chain signature wins the race, an echoed `'0x'` is ignored (the poll
  decides), a rejection fails fast. The mechanism it drives —
  `isEip1271MessageApproved` / `waitForEip1271MessageApproval` — is a pure
  signing-scheme primitive selected from `../signing/`; the arm is policy, the
  mechanism knows no wallet kind (arrow points one way, `wallets/ → ../signing/`).

- **Safe `submittedHash`/confirm invariant.** The handle's `submittedHash` is
  whatever `write()` returned — the internal safeTxHash under relayed execution,
  the on-chain execution tx hash under self-execution. `confirm` never trusts it
  as either: it resolves through the execution event to the real ON-CHAIN tx, and
  the failure throw embeds that on-chain hash — explorer links must point at
  something real.

## The signMessage quartet contract

Each kind's `<kind>SignMessage(params)` signs `params.message` and returns an
`EvmSignedMessage` (`{ signature, kind }`). The kind picks the scheme: `eoa`
delegates to the wallet's raw off-chain sign (rejecting an empty `'0x'` echo);
`safe` runs the EIP-1271 initiate-and-race and may legitimately return the empty
`'0x'` (an on-chain approval the ACS backend verifies via `isValidSignature`). It
honors `params.pollOptions.signal`: a pre-abort short-circuits before any RPC
probe or prompt, and a signature resolving after abort is discarded — via
`assertNotAborted`, the canonical `'aborted'` rejection. **User-facing strings are
pinned** — the empty-signature throw and the two `eip1271-message-approval`
timeout/keep-polling messages are byte-asserted in characterization tests
(`sign-message.test.ts` here, `../signing/eip1271-message-approval.test.ts`);
rewording is a product decision, changed alongside its pin in the same diff.
