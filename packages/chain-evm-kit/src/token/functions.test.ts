import { describe, expect, it, vi } from 'vitest';
import { erc20Abi } from 'viem';
import {
  getSymbol,
  getDecimals,
  getName,
  getTotalSupply,
  getBalance,
  getAllowance,
  getTokenInfo,
  transfer,
  approve,
} from './functions';

// Characterization tests for the generic ERC-20 read/write surface. These pin
// the EXACT `readContract` / `simulateContract` / `writeContract` call shapes
// (address, abi, functionName, args) and the return passthrough / call ordering.
// The abi bound to every call is viem's `erc20Abi` (imported as `abi` inside the
// module) — asserted by reference identity so an abi swap is caught.

const TOKEN = '0x1111111111111111111111111111111111111111' as `0x${string}`;
const ACCOUNT = '0x2222222222222222222222222222222222222222' as `0x${string}`;
const OWNER = '0x3333333333333333333333333333333333333333' as `0x${string}`;
const SPENDER = '0x4444444444444444444444444444444444444444' as `0x${string}`;
const TO = '0x5555555555555555555555555555555555555555' as `0x${string}`;

/** Fake PublicClient exposing a spied `readContract`. */
const readClient = (readContract: ReturnType<typeof vi.fn>) =>
  ({ readContract }) as unknown as import('viem').PublicClient;

// ── thin readers ────────────────────────────────────────────────────────────

describe('getSymbol', () => {
  it('reads {address,abi,functionName:symbol} and passes the value through', async () => {
    const readContract = vi.fn().mockResolvedValue('CLQ');
    const out = await getSymbol(readClient(readContract), { token: TOKEN });
    expect(out).toBe('CLQ');
    expect(readContract).toHaveBeenCalledTimes(1);
    expect(readContract).toHaveBeenCalledWith({
      address: TOKEN,
      abi: erc20Abi,
      functionName: 'symbol',
    });
  });
});

describe('getDecimals', () => {
  it('reads functionName:decimals and passes through', async () => {
    const readContract = vi.fn().mockResolvedValue(6);
    const out = await getDecimals(readClient(readContract), { token: TOKEN });
    expect(out).toBe(6);
    expect(readContract).toHaveBeenCalledWith({
      address: TOKEN,
      abi: erc20Abi,
      functionName: 'decimals',
    });
  });
});

describe('getName', () => {
  it('reads functionName:name and passes through', async () => {
    const readContract = vi.fn().mockResolvedValue('Clique');
    const out = await getName(readClient(readContract), { token: TOKEN });
    expect(out).toBe('Clique');
    expect(readContract).toHaveBeenCalledWith({
      address: TOKEN,
      abi: erc20Abi,
      functionName: 'name',
    });
  });
});

describe('getTotalSupply', () => {
  it('reads functionName:totalSupply and passes through (bigint)', async () => {
    const readContract = vi.fn().mockResolvedValue(1_000n);
    const out = await getTotalSupply(readClient(readContract), { token: TOKEN });
    expect(out).toBe(1_000n);
    expect(readContract).toHaveBeenCalledWith({
      address: TOKEN,
      abi: erc20Abi,
      functionName: 'totalSupply',
    });
  });
});

describe('getBalance', () => {
  it('reads functionName:balanceOf with args:[account]', async () => {
    const readContract = vi.fn().mockResolvedValue(42n);
    const out = await getBalance(readClient(readContract), {
      token: TOKEN,
      account: ACCOUNT,
    });
    expect(out).toBe(42n);
    expect(readContract).toHaveBeenCalledWith({
      address: TOKEN,
      abi: erc20Abi,
      functionName: 'balanceOf',
      args: [ACCOUNT],
    });
  });
});

describe('getAllowance', () => {
  it('reads functionName:allowance with args:[owner,spender] (order pinned)', async () => {
    const readContract = vi.fn().mockResolvedValue(7n);
    const out = await getAllowance(readClient(readContract), {
      token: TOKEN,
      owner: OWNER,
      spender: SPENDER,
    });
    expect(out).toBe(7n);
    expect(readContract).toHaveBeenCalledWith({
      address: TOKEN,
      abi: erc20Abi,
      functionName: 'allowance',
      args: [OWNER, SPENDER],
    });
  });
});

// ── getTokenInfo — the 4-eth_call fan-out contract ────────────────────────────
// Documented at react/token/use-token-info.ts:19-26 — 4 separate eth_calls,
// NOT a multicall. We assert exactly 4 readContract calls (one per field) and
// the assembled shape.

describe('getTokenInfo', () => {
  it('issues exactly 4 reads (symbol/decimals/name/totalSupply) and assembles them', async () => {
    const readContract = vi.fn(async ({ functionName }: { functionName: string }) => {
      switch (functionName) {
        case 'symbol':
          return 'CLQ';
        case 'decimals':
          return 18;
        case 'name':
          return 'Clique';
        case 'totalSupply':
          return 21_000_000n;
        default:
          throw new Error(`unexpected functionName ${functionName}`);
      }
    });

    const info = await getTokenInfo(readClient(readContract), { token: TOKEN });

    expect(info).toEqual({
      symbol: 'CLQ',
      decimals: 18,
      name: 'Clique',
      totalSupply: 21_000_000n,
    });
    // 4 discrete eth_calls — the pinned "no multicall" contract.
    expect(readContract).toHaveBeenCalledTimes(4);
    const calledFns = readContract.mock.calls.map((c) => c[0].functionName).sort();
    expect(calledFns).toEqual(['decimals', 'name', 'symbol', 'totalSupply']);
  });
});

// ── transfer / approve — simulate-then-write ordering + arg passthrough ────────

/** Fake PublicClient + WalletClient pair with spied simulate/write. */
const txClients = (
  simulateContract: ReturnType<typeof vi.fn>,
  writeContract: ReturnType<typeof vi.fn>,
) => {
  const account = { address: OWNER } as unknown as import('viem').Account;
  const publicClient = { simulateContract } as unknown as import('viem').PublicClient;
  const walletClient = {
    account,
    writeContract,
  } as unknown as import('viem').WalletClient;
  return { publicClient, walletClient, account };
};

describe('transfer', () => {
  it('simulates transfer(to,amount) then writes the returned request; returns the hash', async () => {
    const order: string[] = [];
    const request = { __sentinel: 'transfer-request' };
    const simulateContract = vi.fn(async (args) => {
      order.push('simulate');
      // Echo the simulate args so we can assert the request that flows to write.
      return { request: { ...request, echoed: args } };
    });
    const writeContract = vi.fn(async () => {
      order.push('write');
      return '0xhash' as `0x${string}`;
    });
    const { publicClient, walletClient, account } = txClients(
      simulateContract,
      writeContract,
    );

    const hash = await transfer(publicClient, walletClient, {
      token: TOKEN,
      to: TO,
      amount: 100n,
    });

    expect(hash).toBe('0xhash');
    expect(order).toEqual(['simulate', 'write']); // simulate strictly before write
    expect(simulateContract).toHaveBeenCalledWith({
      address: TOKEN,
      abi: erc20Abi,
      functionName: 'transfer',
      args: [TO, 100n],
      account,
    });
    // writeContract receives exactly the `request` object from simulate.
    expect(writeContract).toHaveBeenCalledWith({ ...request, echoed: expect.anything() });
  });

  it('propagates a simulate error and never writes', async () => {
    const writeContract = vi.fn();
    const simulateContract = vi.fn(async () => {
      throw new Error('simulate reverted');
    });
    const { publicClient, walletClient } = txClients(simulateContract, writeContract);

    await expect(
      transfer(publicClient, walletClient, { token: TOKEN, to: TO, amount: 1n }),
    ).rejects.toThrow('simulate reverted');
    expect(writeContract).not.toHaveBeenCalled();
  });
});

describe('approve', () => {
  it('simulates approve(spender,amount) then writes the returned request; returns the hash', async () => {
    const order: string[] = [];
    const request = { __sentinel: 'approve-request' };
    const simulateContract = vi.fn(async () => {
      order.push('simulate');
      return { request };
    });
    const writeContract = vi.fn(async () => {
      order.push('write');
      return '0xapprovehash' as `0x${string}`;
    });
    const { publicClient, walletClient, account } = txClients(
      simulateContract,
      writeContract,
    );

    const hash = await approve(publicClient, walletClient, {
      token: TOKEN,
      spender: SPENDER,
      amount: 500n,
    });

    expect(hash).toBe('0xapprovehash');
    expect(order).toEqual(['simulate', 'write']);
    expect(simulateContract).toHaveBeenCalledWith({
      address: TOKEN,
      abi: erc20Abi,
      functionName: 'approve',
      args: [SPENDER, 500n],
      account,
    });
    expect(writeContract).toHaveBeenCalledWith(request);
  });

  it('propagates a simulate error and never writes', async () => {
    const writeContract = vi.fn();
    const simulateContract = vi.fn(async () => {
      throw new Error('approve simulate failed');
    });
    const { publicClient, walletClient } = txClients(simulateContract, writeContract);

    await expect(
      approve(publicClient, walletClient, {
        token: TOKEN,
        spender: SPENDER,
        amount: 1n,
      }),
    ).rejects.toThrow('approve simulate failed');
    expect(writeContract).not.toHaveBeenCalled();
  });
});
