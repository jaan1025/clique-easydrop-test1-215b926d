import { expect, it, vi } from "vitest"
import type { TxHistoryResponse } from "../../model"
import type { AcsClient } from "../../transport"
import { getTxHistory } from "./tx-history"

it("preserves ACS history status, nullable actors, and opaque extra fields", async () => {
  const response: TxHistoryResponse = {
    total: 1,
    records: [
      {
        id: 12,
        address: "relayer",
        txHash: "hash",
        appId: "org-a",
        chainId: "1",
        nonce: "1",
        status: "Pending",
        txType: "claim",
        iss: null,
        aud: null,
        extra: { raw_tx: "keep this key" },
        createdAt: "2026-11-17T00:00:00",
      },
    ],
  }
  const request = vi.fn().mockResolvedValue(response)
  const client: AcsClient = { kind: "admin", request }
  const iss = "https://pass.example.test"

  await expect(getTxHistory(client, { appId: "org-a", iss, limit: 20, offset: 0 })).resolves.toEqual(response)
  expect(request).toHaveBeenCalledWith(
    "/admin/history/org-a",
    expect.objectContaining({
      query: expect.objectContaining({ iss, limit: 20, offset: 0 }),
    }),
  )
})
