import type { AcsClient } from '../../transport';
import { requireAppId } from '../../transport';
import {
  type Allocation,
  type AppScope,
  type AllocationQueryParams,
  type AllocationResponse,
  type AllocationSortKey,
} from '../../model';

// Sort-key values are snake_case on the wire (backend enum
// `#[serde(rename_all = "snake_case")]`). Translate at the boundary so consumers
// only ever see camelCase.
const SORT_KEY_WIRE: Record<AllocationSortKey, string> = {
  batch: 'batch',
  addressHandler: 'address_handler',
  streamId: 'stream_id',
};

const buildQuery = (params: AllocationQueryParams) => {
  if ('cursor' in params) {
    return { page: params.page, cursor: params.cursor };
  }
  return {
    page: params.page,
    pageSize: params.pageSize,
    filterBatch: params.filterBatch,
    filterAddressHandler: params.filterAddressHandler,
    filterStreamId: params.filterStreamId,
    filterScheduleCode: params.filterScheduleCode,
    sortKey: params.sortKey ? SORT_KEY_WIRE[params.sortKey] : undefined,
    sortOrder: params.sortOrder,
  };
};

interface WireAllocation {
  id: number;
  batch: string;
  address_handler: string;
  allocation: string;
  claim_at: string | null;
  sig?: string;
  extra?: Allocation['extra'];
}

interface WireAllocationResponse {
  allocations: WireAllocation[];
  cursor: string;
  total: number;
}

const fromWireAllocation = (wire: WireAllocation): Allocation => {
  const extra = wire.extra ?? null;
  return {
    id: wire.id,
    batch: wire.batch,
    addressHandler: wire.address_handler,
    allocation: wire.allocation,
    claimAt: wire.claim_at,
    ...(wire.sig === undefined ? {} : { sig: wire.sig }),
    extra,
  };
};

const fromWireAllocations = (
  wire: WireAllocationResponse,
): AllocationResponse => ({
  allocations: wire.allocations.map(fromWireAllocation),
  cursor: wire.cursor,
  total: wire.total,
});

export const getAllocations = async (
  client: AcsClient,
  params: AllocationQueryParams & AppScope,
): Promise<AllocationResponse> => {
  const raw = await client.request<WireAllocationResponse>(
    `/admin/allocation/${requireAppId(params, 'getAllocations')}`,
    { query: buildQuery(params) },
  );
  return fromWireAllocations(raw);
};

export interface DeleteAllocationParams extends AppScope {
  batch: string;
  addressHandler: string;
}

export const deleteAllocation = (
  client: AcsClient,
  params: DeleteAllocationParams,
) =>
  client.request<void>(
    `/admin/allocation/${requireAppId(params, 'deleteAllocation')}/${params.batch}/${params.addressHandler}`,
    { method: 'DELETE' },
  );
