# @airdrop/chain-evm-kit
Generic single-chain EVM wallet, transaction, and token primitives — the only package (besides `-evm` leaf files) permitted to import `wagmi` / `@reown/*`.

## Responsibility
Owns every generic EVM capability that is not Clique-contract-specific: wallet-stack initialisation (AppKit + wagmi config, driven by an app-supplied chain list), ERC-20 and native-token reads/writes, transaction sending/confirming, explorer-link derivation, RPC validation, ABI error decoding/formatting, and message signing for EVM wallets. The supported-chain REGISTRY is app-layer data (products: `@airdrop/airdrop-app-shared`'s chain catalog, which also owns the mainnet/testnet grouping, the ACS `SupportedChain` projection, and the Alchemy URL helper; pass: its wallet boot file) — the kit ships no chain list, knows no RPC vendor, and reads no env. Clique distributor/lock/lock-hook contracts live in `@airdrop/airdrop-evm`, not here.

## Layer & positioning
Sits above `@airdrop/acs-client` and `@airdrop/shared` (its only workspace deps), and below `@airdrop/airdrop-evm` and `@airdrop/airdrop-app-shared`.

**Consumed by (upstream):**
- `@airdrop/airdrop-evm` — builds Clique contract clients on top of the kit's tx primitives and error-decoding DI seam (`ErrorAbis`)
- `@airdrop/airdrop-app-shared` — imports `./config` (wagmi init + chain-spec mechanics; it owns the products' chain catalog), `./react` hooks (wallet preflight, token ops), `./transaction` (explorer link), and `./utils` (RPC validation) from `-evm` leaf files

## Boundary — what belongs here, what does NOT
- ✅ wagmi / `@reown/appkit` initialisation and config (`initAppKit` with app-supplied `chains` and `transports`, `getWagmiConfig`)
- ✅ App-supplied Viem chains and Wagmi transports, keyed by chain ID and passed unchanged to the adapter
- ✅ Generic ERC-20 and native-token pure functions and React hooks (read + write)
- ✅ Transaction send/confirm primitives (`walletTx`, `waitForTransactionReceipt`, Safe multisig detection)
- ✅ Pure transaction-calldata envelope decoding (`decodeTransactionCall`, extensible Safe and ERC-7710 decoders)
- ✅ EVM error decoding/formatting and the `ErrorAbis` DI seam (without Clique-specific ABIs)
- ✅ RPC validation (`validateRpc`, `classifyRpcError`)
- ✅ Account-bound message signing for EVM wallets (`useMessageSigner` from `./react`)
- ❌ **No Clique contract code** (distributor, lock, lock-hook — those live in `@airdrop/airdrop-evm`)
- ❌ **No `@solana/*` imports and no import of `@airdrop/chain-solana-kit`** — the two chain kits never import each other
- ❌ **No product/domain logic** (schedule codes, fee codec, batch status — those live in `@airdrop/airdrop-base` or higher)
- ❌ **No app-flow orchestration** (provider composition, auth hooks, claim flows — those live in `@airdrop/airdrop-app-shared`)
- ❌ No chain-classification logic — `resolveChainKind` / `isEvmChainId` belong exclusively in `@airdrop/acs-client`
- ❌ **No chain registry, no env reads, no RPC-vendor knowledge** — which chains an app supports (and their private RPC URLs, e.g. keyed Alchemy endpoints), plus any mainnet/testnet grouping and `SupportedChain` projection, is configured at the app layer and passed in via `initAppKit({ chains, transports })`

## Public surface

| Subpath | Exposes |
|---|---|
| `./config` | `initAppKit`, `getAppKit`, `getWagmiConfig` |
| `./token` | Pure ERC-20 read/write functions (`getBalance`, `getAllowance`, `approve`, `transfer`, `getTokenInfo`, …) |
| `./query` | `queryOptions` / `mutationOptions` factories for all token ops + `evmKeys` / `erc20Keys` key factories (React-free) |
| `./react` | Wallet preflight hooks (`usePreflight`, `useEnsureWalletConnected`, `useEnsureChainSwitched`, `useMessageSigner`), ERC-20 + native token hooks, `useEvmPublicClient`, `useGetTransactionExplorerLink` |
| `./transaction` | Low-level tx primitives: `waitForTransactionReceipt` (+ `WaitForReceiptClient`), `getTransactionExplorerLink`, `decodeTransactionCall` + Safe/delegation decoders + call/decoder types |
| `./wallets` | Wallet-kind-aware pipeline: `walletTx` (send / confirm / sendAndConfirm), `detectEvmWalletKind`, `signMessage` + `assertNonEmptySignature`, `EvmTxHandle` / `EvmSignedMessage` / `SignMessageParams` types |
| `./errors` | `catchRevert`, `formatError`, `toUserError`, `GENERIC_ERROR_ABIS` (`ErrorAbis` DI seam) |
| `./signing` | EIP-1271 message-approval mechanism (`isEip1271MessageApproved`, `waitForEip1271MessageApproval`) |
| `./utils` | `isSmartContractAccount`, `validateRpc`, `classifyRpcError` |

## Message signing

`useMessageSigner({ chainId })` from `./react` returns `undefined` while disconnected,
otherwise `{ account, network, sign(message, { signal }) }`. The account is lowercase,
network is `eip155:<chainId>`, and `sign` resolves to a string. It switches to the target
chain and binds signing to the captured connector and account. Wallet changes and
cancellation reject the request; the signal also stops Safe approval polling.
Safe approval can return `0x`, which is a valid result of the on-chain approval strategy.
Consent UI, message templates, persistence, and ACS orchestration belong upstream.

## Invariants / red lines
- **Single-chain boundary.** `wagmi` and `@reown/*` may be imported ONLY inside this package and `-evm` leaf files. No cross-kit imports between `chain-evm-kit` and `chain-solana-kit`.
- **Error-decoding DI seam.** `GENERIC_ERROR_ABIS` is the kit's own catalog (standard EVM errors). Clique-specific ABIs are composed by `@airdrop/airdrop-evm` into `DEFAULT_ERROR_ABIS` — they do not belong here.
- **Chain classification lives in `@airdrop/acs-client`.** Never add `isSolana`-style ad-hoc sniffing here; use `resolveChainKind` from `@airdrop/acs-client`.
- **`./query` is React-free.** `queryOptions` factories and key factories only; hooks live in `./react`.

## Transaction calldata decoding

`decodeTransactionCall` expands known envelopes into an ordered tree using only
calldata. It makes no RPC calls and needs neither `debug_traceTransaction` nor the
Safe Transaction Service. Fetch the **on-chain transaction hash** first (not a
Safe proposal's `safeTxHash`), then pass the transaction's input:

```ts
import { decodeTransactionCall } from '@airdrop/chain-evm-kit/transaction';

const tx = await publicClient.getTransaction({ hash });
if (tx.to === null) throw new Error('Contract creation has no destination call');
const tree = decodeTransactionCall({
  to: tx.to,
  data: tx.input,
  value: tx.value,
  operation: 'call',
});
```

Every node retains its `call` (`to`, `data`, `value`, `operation`), plus one status:

- `decoded`: recognized envelope, with `decoder`, `functionName` and ordered
  `children`. An empty batch has an empty children array.
- `opaque`: no matching decoder. This may be a direct business call or an
  unsupported wrapper, **not proof that no further internal calls exist**.
- `invalid`: a decoder recognized the envelope but could not parse it; includes
  the decoder name and original error. No fallback to another decoder or partial
  MultiSend batch is returned. Other independently encoded sibling calls remain.
- `depth-limit`: recursion stopped, retaining the unexpanded call. The default
  `maxDepth` is 32; zero leaves only the root.

The built-in Safe decoder supports `execTransaction`,
`execTransactionFromModule`, `execTransactionFromModuleReturnData`, and
`multiSend(bytes)` (the shared MultiSend / MultiSendCallOnly packed format).
Nested Safe and MultiSend envelopes are expanded with the same decoders.
ABI and packed layouts were checked against Safe
[v1.4.1](https://github.com/safe-global/safe-smart-account/tree/v1.4.1/contracts)
and [v1.5.0](https://github.com/safe-global/safe-smart-account/tree/v1.5.0/contracts).
An arbitrary module or ERC-4337 EntryPoint's outer calldata is not automatically
supported just because a Safe is involved later in execution.

The built-in `delegationTransactionCallDecoder` supports ERC-7710
`redeemDelegations(bytes[],bytes32[],bytes[])`, as used by MetaMask's
[DelegationManager v1.3.0](https://github.com/MetaMask/delegation-framework/blob/v1.3.0/src/DelegationManager.sol).
It decodes ERC-7579 single-default packed calls and batch-default ABI tuples in
redemption/execution order. TRY, delegatecall and custom modes are rejected;
these do not share the same atomic execution semantics. Permission contexts are
opaque authorization data, not additional encoded calls. Caveat-hook/runtime
calls are not inferred. The caller must still correlate the receipt's domain
events with the decoded calls.

### Extending and scoping decoders

Implement `TransactionCallDecoder`: `decode(call)` returns
`{ functionName, calls }`, returns `null` for a non-match, or throws for a
recognized malformed payload. Pass `decoders: [myDecoder, safeTransactionCallDecoder, delegationTransactionCallDecoder]`
to add a format. The list replaces the defaults and the first matching decoder
wins; there is no mutable global registry. Decoders belong alongside the Safe
decoder when they implement another reusable EVM format, not in business hooks.

The built-in decoders recognize **byte formats by selector**, not wallet identity.
When identity matters, scope a decoder to caller-verified addresses in its `decode`
function before delegating to `safeTransactionCallDecoder.decode(call)`. The kit
does not ship chain-specific address registries or probe the current wallet.

### Interpretation boundary

The tree describes **encoded intentions**, not an execution trace. `to` and
`value` are encoded fields: delegatecall keeps the calling contract's context and
ignores the encoded value. In MultiSend v1.5.0, a zero destination resolves to the
executing context; the parser retains the encoded zero address. It does not infer
`msg.sender`, storage context, recipient, or actual value transfers.

Successful decoding does not establish signatures, permissions, MultiSendCallOnly's
operation restrictions, or execution success. Safe can emit `ExecutionFailure`
even when the outer transaction receipt succeeds. Upstream code must verify the
relevant execution outcome and correlate domain events before treating a decoded
call as a successful historical action. Gas-refund, guard and other runtime calls
that are not explicitly encoded children are not part of this tree.

Business ABI decoding and interpretation remain upstream. For example, finding a
Distributor claim and reading its config index belongs to `@airdrop/airdrop-evm`;
recovering the config ID at that point in history requires additional evidence.
This primitive does not change existing claim or stream lookup behavior.
