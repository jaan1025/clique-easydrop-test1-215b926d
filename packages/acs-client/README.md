# @airdrop/acs-client

Clique backend (ACS) wire model, HTTP client, and the single chain-classification point for the monorepo.

## Responsibility

Owns everything that touches ACS at the wire level: the domain type model (`Allocation`, `Batch`, `AppConf`, …), the HTTP transport (`createAcsConfig`, `createAcsClient`, `AcsError`), action free-functions, TanStack Query factories, and React hooks. Also owns the **sole chain-classification gate** (`resolveChainKind` / `isEvmChainId` / `isSolanaChainId` / `ChainKind`) — every chain dispatch in the monorepo originates here. Frozen dual-format contracts (ACS chainId grammar, EVM address lowercasing, base58 predicates, CSV sha256, schedule-code byte helpers) live here and ship whole.

## Layer & positioning

Sits above `@airdrop/shared` (generic zero-dependency utils) and `viem` (EVM types/encoding only). It has **no chain SDK dependency** — no wagmi, no @solana/*, no chain-evm-kit, no chain-solana-kit.

Consumed directly by:

- `apps/claim` — connection setup, eligibility reads and claim orchestration.
- `@airdrop/airdrop-base` and the EVM/Solana/Sui contract packages — wire models, allocation proofs and claim requests.
- The EVM/Solana/Sui chain kits — shared model types. Apps and claim features prepare ACS ToS messages; `@airdrop/tos-signer-base` executes prepared requests without an ACS dependency.

## Boundary — what belongs here, what does NOT

- ✅ ACS wire types, camelCase transport layer, HTTP action free-functions
- ✅ `resolveChainKind` / `isEvmChainId` / `isSolanaChainId` / `ChainKind` — the single classification point
- ✅ EVM address normalization (`normalizeEvmAddress`, `withNormalizedAddresses`)
- ✅ Frozen dual-format contracts: ACS chainId grammar, base58 predicates, CSV sha256, ToS byte helpers
- ✅ TanStack Query factories (`./query`) and React hooks (`./react`) — optional peers, no hard dep
- ❌ **No chain SDK** — no wagmi, no `@reown/*`, no `@solana/*`, no chain-evm-kit, no chain-solana-kit
- ❌ No product business logic (claimable math, fee encoding, schedule presets — those belong in `@airdrop/airdrop-base`)
- ❌ No UI components, no Tailwind, no router
- ❌ No app-flow orchestration (resource selection and login flows belong in the consuming application)
- ❌ No ad-hoc chainId/address sniffing in callers — all chain classification goes through this package's predicates

## Invariants / red lines

- **Frozen dual-format contracts must ship whole.** The ACS chainId grammar (EVM decimal string vs `sol:<cluster>`), EVM address lowercasing, base58 predicates, and CSV sha256 are byte-level idempotency contracts. Never "clean them up" or unify the two arms.
- **Chain-kit-free.** `pnpm check-types` must pass with deps `@airdrop/shared` + `viem` only. Any wagmi or @solana/* import is a boundary violation.
- **Single classification point.** `resolveChainKind` / `isEvmChainId` / `isSolanaChainId` are the only place raw chainIds are classified. Callers must not sniff ad-hoc.
- **Separate handler identity from wallet addresses.** Allocation filters, forward binding lookups, quote and co-sign requests preserve the exact handler string. Only actual EVM wallet inputs (including reverse/bound lookups and JWT/ToS addresses) use the established lowercase contract. Query keys distinguish handler case, lookup mode, deployment and wallet selection. Solana base58 is never lowercased.

---

## Exports

| Subpath       | Exports                                                                                                                                                                                                                                          | Peer deps                      |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| `.`           | Root convenience barrel — re-exports every subpath below under one specifier.                                                                                                                                                                    | (per imported subpath)         |
| `./model`     | Wire model + classification grammar + byte contracts: domain types (`Allocation`, `FeeMode`, …), `resolveChainKind` / `isEvmChainId` / `isSolanaChainId`, `normalizeEvmAddress` / `withNormalizedAddresses`, CSV/schedule-code/ToS byte helpers. | none                           |
| `./transport` | `createAcsConfig`, `createAcsClient`, `AcsError`, `AcsErrorCode`, `requireAppId` / `requireDeployment`, header grammar.                                                                                                                          | none                           |
| `./actions`   | Action free functions (`getAllocations`, `connectAddress`, `getHealth`, …) + their param/response types.                                                                                                                                         | none                           |
| `./query`     | `acsKeys`, per-action `*QueryOptions` / `*MutationOptions` factories (`allocationsQueryOptions`, `allocationsByAddressQueryOptions`, …).                                                                                                              | `@tanstack/react-query`        |
| `./react`     | `AcsProvider`, `useAdminClient` / `usePublicClient`, query hooks (`useAllocations`, `useAllocationsByAddress`, …), mutation hooks (`useSetClaimRoot`, `useConnectAddress`, …).                                                                        | React, `@tanstack/react-query` |

For the full list per subpath, see `src/{model,transport,actions,query,react}/index.ts`. Peer deps are marked optional in `package.json`, so consumers that only import `./model` / `./transport` / `./actions` don't need to install React / TanStack Query.

`sha256Hex` is a generic Web Crypto utility exported by `@airdrop/shared/utils`.
ACS keeps its ToS-specific `buildTosHash` and `buildToSMessage` contracts in `/model`.

## Connection and resource scope

`createAcsConfig` owns the backend URL, authentication and transport options. It
lazily creates a public client and, when configured, an admin client. Each
resource operation receives its target through its own parameters.

| Operation                                                            | Resource parameters                                                                                 |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Health, list or create organizations                                 | None                                                                                                |
| ToS, app configuration, address bindings, admin allocation lists     | `appId`                                                                                             |
| Allocation reads within a deployment, claim signatures, relay writes | `appId`, `deploymentId`                                                                             |
| Deployment configuration                                             | `appId`, `name` (the deployment identifier)                                                         |
| App-wide allocations                                                 | `appId`; optional `deploymentId` filters the results and is required for gated-app ToS verification |

`AppScope` and `DeploymentScope` are exported from `/model`. Actions require
resolved resource IDs. Dependent read hooks skip while their required inputs
are unavailable. Pass `undefined` for a pending app ID or deployment ID.

## Use without React

```ts
import { createAcsConfig } from '@airdrop/acs-client/transport';
import { getAllocationsByAddress, getAppConf } from '@airdrop/acs-client/actions';

const config = createAcsConfig({
  baseUrl: 'https://acs.example.com',
  // Configure admin credentials only in an appropriately authorized runtime.
  admin: { credential: process.env.ACS_API_KEY! },
});
const client = config.getClient('public');
const admin = config.getClient('admin');

const [first, second] = await Promise.all([
  getAllocationsByAddress(client, {
    appId: 'app-a',
    deploymentId: 'deployment-1',
    address: 'member',
  }),
  getAllocationsByAddress(client, {
    appId: 'app-b',
    deploymentId: 'deployment-2',
    address: 'member',
  }),
]);
const app = await getAppConf(admin, { appId: 'app-a' });
```

Call actions as `action(client, params)`. Reuse the same client for resources
on the same ACS backend with the same credential. ACS authorizes each request
against its target resource.

The admin client sends `admin.credential` in the `x-api-key` header. It accepts
origin-relative request paths and rejects redirects. Set `onUnauthorized` to
handle an admin 401 and `isCurrent` to reject requests from a superseded
session. Set `onPublicUnauthorized` to handle a public 401 separately. Public
claim requests carry the explicit ToS signature.

### ACS 4.25 management operations

- Discover authorized organizations with `listAppConfs` or `useListAppConfs`.
  The server can return an empty list for a valid session.
- Create organizations with `createOrg` and update terms with `updateOrgTos`.
  Check exact grants with `hasAcsPermission` when rendering controls.
- Use `createProject`, `saveProjectDeployment`, and `saveHookDeployment` to
  create a project and record confirmed deployment addresses.
- Use `submitConfiguration` and `saveConfiguration` to submit configuration
  transactions and save the configuration. The submit result carries all
  transaction hashes.
- Use `uploadBatch`, `approveBatches`, `rejectBatches`, and `configureBatches`
  for batch operations. Pass the reviewed `migrationVersion` on versioned
  writes so ACS can detect a competing update.

### Allocation and address lookups

```ts
import {
  getAllocation,
  getBoundAddressAllocation,
  getAddressBindings,
  getAddressBindingsByAddress,
  getAppAllocationsByAddress,
} from '@airdrop/acs-client/actions';

const scope = { appId, deploymentId };
const allocation = await getAllocation(client, {
  ...scope,
  batch,
  addressHandler,
  sig,
});
const boundAllocation = await getBoundAddressAllocation(client, {
  ...scope,
  batch,
  address,
  sig,
});
const byHandler = await getAddressBindings(client, { appId, addressHandler });
const byWallet = await getAddressBindingsByAddress(client, { appId, address });
const allAllocations = await getAppAllocationsByAddress(client, { appId, address });
```

Single-batch reads return `Allocation | null` by selecting a batch from the
allocation list. Direct handler lookups preserve case. Bound-wallet lookups
normalize EVM wallet addresses only, return `null` when unbound, and propagate
ambiguous binding errors without falling back to the wallet's own allocation.

Binding queries return `{ data: { addressHandler, wallet } }`. A missing reverse
mapping remains a 404; multiple handlers remain an error. Lookup direction is
fixed by the action, not a caller-provided flag.

### Errors

```ts
import { isAcsError, AcsErrorCode } from '@airdrop/acs-client/transport';

try {
  await getAllocation(client, { appId, deploymentId, batch, addressHandler });
} catch (error) {
  if (isAcsError(error) && error.code === AcsErrorCode.AllocationNotFound) {
    // Handle this backend error in the application's flow.
  }
  throw error;
}
```

Transport errors are tagged `AcsError` values with `status`, `statusText`,
`body`, `url`, `message`, and optional numeric `code`. Caller cancellation is
propagated unchanged. Missing/empty action scope fails before sending a request.

## Use with React

`AcsProvider` supplies the connection. The application selects resources through
environment configuration, routes or user state and passes them explicitly.
Changing the selected project does not require rebuilding the connection.

```tsx
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createAcsConfig } from '@airdrop/acs-client/transport';
import {
  AcsProvider,
  useAllocationsByAddress,
  useToS,
} from '@airdrop/acs-client/react';

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const [config] = useState(() => createAcsConfig({ baseUrl: '/acs' }));
  return (
    <QueryClientProvider client={queryClient}>
      <AcsProvider config={config}>{children}</AcsProvider>
    </QueryClientProvider>
  );
}

export function AllocationTotal({
  appId,
  deploymentId,
  address,
}: {
  appId: string;
  deploymentId: string;
  address: string | undefined;
}) {
  const allocations = useAllocationsByAddress({ appId, deploymentId, address });
  const tos = useToS({ appId });
  return (
    <div>
      {tos.data?.content}: {allocations.data?.totalAllocation.toString()}
    </div>
  );
}
```

Read hooks accept `query` options such as `enabled`, `select`, and `staleTime`.
`useAllocationsByAddress` returns `{ byBatch, batches, totalAllocation }`. Use
`query.select` to select one batch. For a direct lookup, pass the exact handler
as `address`. For a bound-wallet lookup, set `isBoundAddress` to `true`.

Pass scope with the write payload in the mutation variables.

```tsx
const update = useUpdateAppConf();
update.mutate({ appId, ops, migrationVersion });

const setRoot = useSetClaimRoot();
setRoot.mutate({ appId, deploymentId, projectAdmin, root, configuration });
```

Hooks that invalidate caches use the submitted variables' `appId`, even if the
selected project changes before completion. Configuration writes/deployments,
allocation uploads/deletes and relayer creation have targeted invalidation;
other mutations require the caller to invalidate dependent reads.

### Query factories and cache identity

```ts
import {
  allocationsByAddressQueryOptions,
  acsKeys,
} from '@airdrop/acs-client/query';

await queryClient.prefetchQuery(
  allocationsByAddressQueryOptions(client, {
    appId,
    deploymentId,
    address,
  }),
);
queryClient.invalidateQueries({ queryKey: acsKeys.admin.appConf(appId) });
```

Factories accept the same explicit resource scope as their reads. Keys include
the app/deployment and endpoint-specific inputs, allowing independent queries
for multiple projects on one `QueryClient`. Clear or replace the resource
query cache when the backend or authenticated session changes.

Organization lists depend on the caller's grants. Their query keys are
partitioned by client by default. To reuse an organization list across clients
for the same backend and session, supply the same non-secret
`admin.cacheScope`. Change it when the session or grants change.

## Wire conventions

- Consumer parameters use camelCase. Endpoint wrappers translate backend fields
  such as `deploymentId` → `deployment` for relay requests.
- Snake-case responses are normalized by the endpoints that require it.
- Exact allocation handlers remain unchanged; wallet operations normalize EVM
  addresses while preserving Solana base58.
- Chain classification, schedule encoding, Merkle leaf encoding and ToS message
  construction retain their existing byte contracts.
