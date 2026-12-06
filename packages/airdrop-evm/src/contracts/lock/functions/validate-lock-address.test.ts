import { describe, expect, it, vi } from 'vitest';
import { BaseError, ContractFunctionZeroDataError, zeroAddress } from 'viem';
import { validateLockAddress } from './validate-lock-address';

const LOCK = '0x1111111111111111111111111111111111111111';
const client = () => ({
  getCode: vi.fn().mockResolvedValue('0x6000'),
  readContract: vi.fn().mockResolvedValueOnce(12n).mockResolvedValueOnce([
    zeroAddress, zeroAddress, zeroAddress, 0n, 0n, 0n, 0n, 0n, 0n, 0n, 0n,
  ]),
});

describe('validateLockAddress', () => {
  it('probes both CliqueLock reads at the trimmed address', async () => {
    const rpc = client();
    await validateLockAddress(rpc as never, ` ${LOCK} `);
    expect(rpc.getCode).toHaveBeenCalledWith({ address: LOCK });
    expect(rpc.readContract).toHaveBeenNthCalledWith(2, expect.objectContaining({
      address: LOCK, functionName: 'streams', args: [12n],
    }));
  });
  it.each(['invalid', zeroAddress])('rejects %s before RPC', async (address) => {
    const rpc = client();
    await expect(validateLockAddress(rpc as never, address)).rejects.toThrow('non-zero EVM');
    expect(rpc.getCode).not.toHaveBeenCalled();
  });
  it.each([undefined, '0x'])('rejects missing deployed code: %s', async (code) => {
    const rpc = client();
    rpc.getCode.mockResolvedValue(code);
    await expect(validateLockAddress(rpc as never, LOCK)).rejects.toThrow('No contract');
    expect(rpc.readContract).not.toHaveBeenCalled();
  });
  it('reports incompatible reads', async () => {
    const rpc = client();
    rpc.readContract.mockReset().mockRejectedValue(new BaseError('read failed', {
      cause: new ContractFunctionZeroDataError({ functionName: 'nextStreamId' }),
    }));
    await expect(validateLockAddress(rpc as never, LOCK)).rejects.toThrow('expected CliqueLock');
  });
  it.each(['getCode', 'readContract'] as const)('preserves %s RPC failures', async (method) => {
    const rpc = client();
    const failure = new BaseError('RPC unavailable');
    rpc[method].mockReset().mockRejectedValue(failure);
    await expect(validateLockAddress(rpc as never, LOCK)).rejects.toBe(failure);
  });
});
