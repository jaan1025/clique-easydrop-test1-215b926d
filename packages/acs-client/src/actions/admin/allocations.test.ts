import { describe, expect, it, vi } from 'vitest';
import type { AcsClient } from '../../transport';
import { getAllocations } from './allocations';

describe('getAllocations', () => {
  it('maps the ACS 4.25.1 allocation envelope and preserves opaque extra JSON', async () => {
    const wireResponse = {
      allocations: [
        {
          id: 73,
          batch: 'airdrop-beta',
          address_handler: '0x8f3c000000000000000000000000000000000021',
          allocation: '1250000000000000000',
          claim_at: '2026-11-17T04:12:33',
          sig: '0xdeadbeef',
          extra: {
            stakeHolder: 'Ada Lovelace',
            recipient: '0x8f3c000000000000000000000000000000000021',
            scheduleCode: 'linear_30d',
            category: 'community',
            proof: ['0x01', '0x02'],
            source_payload: {
              payout_group: 'tier_1',
              entries: [{ leaf_index: 9, verified: true }],
            },
            'custom-key': 'preserve',
          },
        },
        {
          id: 74,
          batch: 'airdrop-beta',
          address_handler: '0x8f3c000000000000000000000000000000000022',
          allocation: '2500000000000000000',
          claim_at: null,
        },
      ],
      cursor: 'eyJwYWdlX3NpemUiOjI1fQ',
      total: 2,
    };
    const request = vi.fn().mockResolvedValue(wireResponse);
    const client: AcsClient = {
      kind: 'admin',
      request,
    };

    const result = await getAllocations(client, {
      appId: 'org-a',
      page: 2,
      pageSize: 25,
      filterBatch: ['airdrop-beta'],
      filterAddressHandler: '0x8f3c000000000000000000000000000000000021',
      filterStreamId: 73,
      filterScheduleCode: ['linear_30d'],
      sortKey: 'addressHandler',
      sortOrder: 'asc',
    });

    expect(result).toEqual({
      allocations: [
        {
          id: 73,
          batch: 'airdrop-beta',
          addressHandler: '0x8f3c000000000000000000000000000000000021',
          allocation: '1250000000000000000',
          claimAt: '2026-11-17T04:12:33',
          sig: '0xdeadbeef',
          extra: wireResponse.allocations[0]!.extra,
        },
        {
          id: 74,
          batch: 'airdrop-beta',
          addressHandler: '0x8f3c000000000000000000000000000000000022',
          allocation: '2500000000000000000',
          claimAt: null,
          extra: null,
        },
      ],
      cursor: 'eyJwYWdlX3NpemUiOjI1fQ',
      total: 2,
    });
    expect(result.allocations[0]!.extra).toBe(wireResponse.allocations[0]!.extra);

    expect(request).toHaveBeenCalledExactlyOnceWith(
      '/admin/allocation/org-a',
      {
        query: {
          page: 2,
          pageSize: 25,
          filterBatch: ['airdrop-beta'],
          filterAddressHandler: '0x8f3c000000000000000000000000000000000021',
          filterStreamId: 73,
          filterScheduleCode: ['linear_30d'],
          sortKey: 'address_handler',
          sortOrder: 'asc',
        },
      },
    );
  });
});
