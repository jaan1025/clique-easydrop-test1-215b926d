# @airdrop/shared

Shared utilities, React hooks, storage, and HTTP helpers for the monorepo.

## Responsibility

Provides formatting, byte helpers, async primitives, error extraction, a typed event bus, generic React hooks, a Jotai map backed by localStorage, and Axios helpers. The separate `/env` entry point reads template environment settings at module load.

## Layer & positioning

The bottommost layer. Nothing in `@airdrop/shared` imports any other `@airdrop/*` package.

## Boundary — what belongs here, what does NOT

- ✅ Pure string, number, bigint, date, byte, address-display, and encoding utilities
- ✅ Generic React hooks with no domain or UX side-effects (`useFlowState`, `useNow`, `useTimeLeft`, `usePersistFn`, `useIsMobileLayout`, …)
- ✅ Jotai-backed `usePersistMap` (localStorage persist, no domain key policy)
- ✅ Typed global event bus (`eventemitter3`) + `GlobalEventMap` augmentation protocol — the bus ships empty; consuming packages declare their events via `declare module`
- ✅ Error extraction (`extractErrorMessage`) — generic, never Clique-ACS-specific copy
- ✅ Bare axios client factory (`createClient`) — no auth/app-id grammar, no 401 handling, no camelCase transform
- ✅ Shared constants with no home elsewhere (WalletConnect fallback project ID, `EVENTS.Unauthorized` key)
- ❌ **No chain SDK** — zero `wagmi`/`@reown`, zero `@solana/*`, zero viem contract calls
- ❌ **No domain/product logic** — no ACS wire types, no schedule math, no fee codec, no distributor concepts
- ❌ **No Clique-ACS policy** — `@airdrop/acs-client/transport` owns ACS credentials and HTTP error handling.
- ❌ **No router** — no TanStack Router, no Next.js `useRouter`, no navigation side-effects
- ❌ **No upward imports** — must never import any `@airdrop/*` package

## Public surface

| Subpath | Exports |
|---|---|
| `@airdrop/shared/constants` | `EVENTS` key constants + `WALLET_CONNECT_FALLBACK_PROJECT_ID` |
| `@airdrop/shared/env` | Environment settings for claim and registration apps |
| `@airdrop/shared/errors` | `extractErrorMessage` — normalize any caught value to a user-safe string |
| `@airdrop/shared/event` | Typed `GlobalEventMap` augmentation interface, sync + async global bus helpers (`emitGlobalEvent`, `addGlobalEventListener`, `emitGlobalAsyncEvent`, …), React adapters (`useGlobalEvent`, `useGlobalAsyncEvent`) |
| `@airdrop/shared/hooks` | Generic React hooks: `useFlowState`, `usePersistFn`, `useAsyncPersistFn`, `useIsMobileLayout`, `useDeviceDetection`, `useNow`, `useTimeLeft`, `useTimeReached`, `useResolvePathname`, `useCountdownLeft`, `useDisclosure` |
| `@airdrop/shared/state` | `usePersistMap` subscribes to a map. `usePersistMapAccess` returns read and write methods bound to a specified identifier. |
| `@airdrop/shared/utils` | All pure utils: `match`, `bytes`, `number`, `case-deep`, `string`, `predicate`, `json`, `date`, `address`, `env`, `encoding`, `async` (including `withAbort`), `storage`, and `sha256Hex` |
| `@airdrop/shared/utils/address` | Address display helpers only (chain-agnostic) |
| `@airdrop/shared/utils/number` | Number/bigint formatting + parsing |
| `@airdrop/shared/utils/date` | UTC-pinned date parsing |
| `@airdrop/shared/utils/format-date` | Format dates with a compact set of display patterns |
| `@airdrop/shared/utils/duration` | UTC calendar arithmetic |
| `@airdrop/shared/client` | `createClient` creates an Axios instance with caller-supplied interceptors. `createRequester` returns response data and supports optional camel-casing. |

## Invariants / red lines

- **No `@airdrop/*` imports.** This package has zero intra-monorepo dependencies. Any util that needs another `@airdrop/*` package does not belong here.
- **`/utils` stays pure-util.** The `utils` subpath intentionally excludes `client`/`event`/`state`/`hooks` re-exports so consumers that only need pure utils do not pull in `axios`, `jotai`, or `react`.
- **`GlobalEventMap` is empty by default.** The event bus carries no Clique-specific event names; consuming packages augment the interface via `declare module '@airdrop/shared/event'`. This keeps the bus generic and the package free of domain coupling.
- **`createClient` carries no policy.** Callers such as `@airdrop/acs-client/transport` supply auth headers, 401 handling, and error messages.
