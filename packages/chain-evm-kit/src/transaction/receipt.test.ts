import { beforeEach, describe, expect, it, vi } from "vitest"
import type { ReplacementReason, Transaction, TransactionReceipt } from "viem"
import type { ErrorAbis } from "../errors/abis"
import { getRevertMessageForTx } from "../errors/format"
import { waitForTransactionReceipt, type WaitForReceiptClient } from "./receipt"

vi.mock("../errors/format", () => ({ getRevertMessageForTx: vi.fn() }))

const decodeRevert = vi.mocked(getRevertMessageForTx)
const submittedHash = "0x12"
const original = {
  status: "success",
  transactionHash: `0x${"00".repeat(31)}12`,
} as TransactionReceipt
const replacement = {
  ...original,
  transactionHash: `0x${"22".repeat(32)}`,
} satisfies TransactionReceipt
const errorAbis: ErrorAbis = []

function mockReceipt(
  receipt: TransactionReceipt,
  replaced?: { reason: ReplacementReason; transactionReceipt: TransactionReceipt },
) {
  const wait = vi.fn<WaitForReceiptClient["waitForTransactionReceipt"]>(async ({ onReplaced }) => {
    if (replaced) {
      onReplaced?.({
        ...replaced,
        replacedTransaction: { hash: original.transactionHash } as Transaction,
        transaction: { hash: replaced.transactionReceipt.transactionHash } as Transaction,
      })
    }
    return receipt
  })
  return {
    client: { waitForTransactionReceipt: wait } as unknown as WaitForReceiptClient,
    wait,
  }
}

describe.each([
  ["default", undefined],
  ["explicit false", { requireOriginalHash: false }],
] as const)("legacy receipt behavior (%s)", (_label, options) => {
  beforeEach(() => decodeRevert.mockReset())

  it("waits on the padded hash and returns the original receipt", async () => {
    const { client, wait } = mockReceipt(original)
    await expect(
      waitForTransactionReceipt(client, submittedHash, undefined, options),
    ).resolves.toBe(original)
    expect(wait).toHaveBeenCalledWith({
      hash: original.transactionHash,
      onReplaced: expect.any(Function),
    })
  })

  it.each(["replaced", "repriced"] as const)("returns a successful %s receipt", async (reason) => {
    const { client } = mockReceipt(original, { reason, transactionReceipt: replacement })
    await expect(
      waitForTransactionReceipt(client, submittedHash, undefined, options),
    ).resolves.toBe(replacement)
  })

  it("preserves the cancellation error", async () => {
    const { client } = mockReceipt(replacement, {
      reason: "cancelled",
      transactionReceipt: replacement,
    })
    await expect(
      waitForTransactionReceipt(client, submittedHash, errorAbis, options),
    ).rejects.toThrow(/^failed: Transaction canceled$/)
    expect(decodeRevert).not.toHaveBeenCalled()
  })

  it("uses the generic revert error without ABIs", async () => {
    const { client } = mockReceipt({ ...original, status: "reverted" })
    await expect(
      waitForTransactionReceipt(client, submittedHash, undefined, options),
    ).rejects.toThrow(/^failed: Transaction reverted$/)
    expect(decodeRevert).not.toHaveBeenCalled()
  })

  it("decodes an original revert using the caller's hash", async () => {
    const { client } = mockReceipt({ ...original, status: "reverted" })
    decodeRevert.mockResolvedValueOnce("Original revert")
    await expect(
      waitForTransactionReceipt(client, submittedHash, errorAbis, options),
    ).rejects.toThrow(/^failed: Original revert$/)
    expect(decodeRevert).toHaveBeenCalledWith(client, submittedHash, errorAbis)
  })

  it("decodes a replacement revert using the replacement hash", async () => {
    const { client } = mockReceipt(original, {
      reason: "replaced",
      transactionReceipt: { ...replacement, status: "reverted" },
    })
    decodeRevert.mockResolvedValueOnce("Replacement revert")
    await expect(
      waitForTransactionReceipt(client, submittedHash, errorAbis, options),
    ).rejects.toThrow(/^failed: Replacement revert$/)
    expect(decodeRevert).toHaveBeenCalledWith(client, replacement.transactionHash, errorAbis)
  })

  it("keeps the generic error when a reverted replacement is missing its hash", async () => {
    const { client } = mockReceipt(original, {
      reason: "replaced",
      transactionReceipt: { status: "reverted" } as TransactionReceipt,
    })
    decodeRevert.mockImplementation(async (_client, hash) =>
      hash === submittedHash ? "Unrelated revert" : undefined,
    )
    await expect(
      waitForTransactionReceipt(client, submittedHash, errorAbis, options),
    ).rejects.toThrow(/^failed: Transaction reverted$/)
  })

  it("propagates an RPC failure as received", async () => {
    const { client, wait } = mockReceipt(original)
    const error = new Error("RPC timed out")
    wait.mockRejectedValueOnce(error)
    await expect(waitForTransactionReceipt(client, submittedHash, undefined, options)).rejects.toBe(
      error,
    )
  })
})

it("requires the submitted transaction hash when the caller opts in", async () => {
  const exact = { requireOriginalHash: true }
  await expect(
    waitForTransactionReceipt(mockReceipt(replacement).client, submittedHash, undefined, exact),
  ).rejects.toThrow("replacement")
  await expect(
    waitForTransactionReceipt(mockReceipt(original).client, submittedHash, undefined, exact),
  ).resolves.toBe(original)
})
