import { describe, expect, it, vi } from "vitest"
import { encodePacked, keccak256, type PublicClient, type WalletClient } from "viem"
import { claim } from "./claim"
import { deriveHandlerHash } from "@airdrop/airdrop-base/distributor"
const mocks = vi.hoisted(() => ({ fee: vi.fn(), send: vi.fn() }))
vi.mock("../reads", () => ({ getRequiredFee: mocks.fee }))
vi.mock("../../../../transaction/send", () => ({ sendTransaction: mocks.send }))
it.each([false, true])(
  "uses the wire hash for both fees and claim in dynamic=%s mode",
  async (dynamic) => {
    const address = "0x52908400098527886E0F7030069857D2E4169EE7"
    const handlerHash = deriveHandlerHash(address, dynamic)
    const root = keccak256(encodePacked(["bytes32", "uint256"], [handlerHash, 100n]))
    const simulateContract = vi.fn().mockResolvedValue({ request: {} })
    const publicClient = { simulateContract } as unknown as PublicClient
    const walletClient = {
      account: { address },
      writeContract: vi.fn().mockResolvedValue("tx"),
    } as unknown as WalletClient
    mocks.fee.mockResolvedValue(5n)
    mocks.send.mockImplementation(async ({ write }) => write())
    await claim(publicClient, walletClient, {
      distributor: address,
      proof: [],
      signature: "0x1234",
      amount: 100n,
      released: 100n,
      onBehalfOf: address,
      handlerHash,
      extra: "0xabcd",
    })
    expect(mocks.fee).toHaveBeenLastCalledWith(publicClient, {
      distributor: address,
      root,
      amount: 100n,
    })
    expect(simulateContract).toHaveBeenCalledWith(
      expect.objectContaining({
        args: [[], "0x1234", 100n, 100n, handlerHash, address, "0xabcd"],
        value: 5n,
      }),
    )
  },
)
