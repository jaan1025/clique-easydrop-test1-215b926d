# @airdrop/tos-signer-base

Chain-independent Terms of Service confirmation, signing and signature caching.

Apps prepare the exact document and message, obtain an account-bound message signer from a chain kit, and submit both to a provider-scoped signing session. This package has no ACS or chain SDK dependency.

```tsx
import {
  TermsSigningProvider,
  useTermsSigning,
} from '@airdrop/tos-signer-base';

<TermsSigningProvider Dialog={ToSDialog}>{children}</TermsSigningProvider>;

const { ensureSigned } = useTermsSigning();
await ensureSigned({
  terms: { scope, content, message },
  signer, // { account, network, sign(message, { signal }) }
});
```

## Responsibilities

- The app or claim feature fetches its document and builds the message. ACS consumers use `buildToSMessage` from `@airdrop/acs-client/model`; registration obtains its message from its own API.
- Chain kits export `useMessageSigner` from `/react`. They bind account/network and handle wallet-specific signing, including Safe and Squads. The signer must reject if its wallet identity is no longer valid.
- The signing session owns cache lookup, consent, signing, cache write and settlement. One provider accepts one active request; another concurrent request rejects without replacing it.
- The app supplies `Dialog: ComponentType<ToSDialogProps>`. Each request mounts a fresh dialog, resetting its consent UI. `skipDialog` skips confirmation but still uses the cache and shows signing progress on a miss.

## Identity and cancellation

Requests snapshot scope, exact message, account, network and signer before asynchronous work. Each signature is stored directly as a localStorage string under `clique:tos-signature:<scope>:<network>:<account>:<digest8>`. `digest8` is the first eight hexadecimal characters (excluding `0x`) of SHA-256 over `JSON.stringify([scope, account, network, message])`.

The ACS claim scope includes the URI-encoded app and deployment IDs. The Products Portal also includes the displayed document hash. An edited document then gets a new cache entry even if the wallet message stays the same. Registration uses the scope `registration`. Chain adapters normalize addresses and the shared layer keeps them verbatim, including case-sensitive Solana addresses. Signatures are opaque strings, including Safe's valid `0x` result.

Storage reads and writes access only the requested entry, without a shared map or reactive cache state. Earlier cache formats are not read; existing users may need to sign once again after upgrading.

Cancel and provider unmount immediately reject the caller and abort the operation. Wallets that cannot cancel their popup may still return later; those results cannot update the cache or a newer dialog. Dialog callbacks carry a request ID so stale callbacks cannot affect a later request. Separate providers have independent interaction state.

## Public exports

- `TermsSigningProvider`, `useTermsSigning`
- `PreparedTerms`, `MessageSigner`, `TermsSigningRequest`
- `ToSDialogProps`, `useScrolledToBottom`
