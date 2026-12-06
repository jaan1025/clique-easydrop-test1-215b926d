import { describe, expect, it } from 'vitest';
import { HttpRequestError, RpcRequestError, TimeoutError } from 'viem';
import { classifyRpcError, validateRpc } from './rpc';

// The synchronous URL-shape guard is a pure branch testable without a network
// client. The `eth_chainId` probe needs a live transport, but its error
// classification is factored into the pure `classifyRpcError` helper — which we
// drive directly with synthetic viem error instances below.

describe('validateRpc — URL guard (pure branch)', () => {
  it('rejects a non-http(s) scheme', async () => {
    await expect(validateRpc('ws://node', 1)).resolves.toEqual({
      ok: false,
      reason: 'invalid-url',
      error: 'RPC URL must start with http(s)://',
    });
  });

  it('rejects an empty string', async () => {
    await expect(validateRpc('', 1)).resolves.toEqual({
      ok: false,
      reason: 'invalid-url',
      error: 'RPC URL must start with http(s)://',
    });
  });

  it('rejects a bare host with no scheme', async () => {
    await expect(validateRpc('rpc.example.com', 1)).resolves.toEqual({
      ok: false,
      reason: 'invalid-url',
      error: 'RPC URL must start with http(s)://',
    });
  });

  it('rejects http(s) with no authority (regex requires at least one char after //)', async () => {
    await expect(validateRpc('https://', 1)).resolves.toEqual({
      ok: false,
      reason: 'invalid-url',
      error: 'RPC URL must start with http(s)://',
    });
  });

  it('is case-sensitive on the scheme — uppercase HTTP is rejected', async () => {
    // The guard regex `^https?:\/\/.+` has no `i` flag.
    await expect(validateRpc('HTTPS://node', 1)).resolves.toEqual({
      ok: false,
      reason: 'invalid-url',
      error: 'RPC URL must start with http(s)://',
    });
  });
});

describe('classifyRpcError — distinguishes failure modes', () => {
  it('classifies a timeout as a definitive unreachable failure (NOT a CORS warning)', () => {
    const result = classifyRpcError(
      new TimeoutError({ body: { method: 'eth_chainId' }, url: 'https://x' }),
    );
    expect(result.ok).toBe(false);
    expect(result).toMatchObject({ ok: false, reason: 'unreachable' });
  });

  it('classifies a non-ok HTTP status as a definitive http-error (NOT a CORS warning)', () => {
    const result = classifyRpcError(
      new HttpRequestError({ status: 503, url: 'https://x' }),
    );
    expect(result.ok).toBe(false);
    expect(result).toMatchObject({ ok: false, reason: 'http-error' });
    if (!result.ok) expect(result.error).toContain('503');
  });

  it('classifies a 4xx HTTP status as a definitive http-error', () => {
    const result = classifyRpcError(
      new HttpRequestError({ status: 404, url: 'https://x' }),
    );
    expect(result).toMatchObject({ ok: false, reason: 'http-error' });
    if (!result.ok) expect(result.error).toContain('404');
  });

  it('treats an opaque fetch failure (HttpRequestError with NO status) as the soft CORS warning', () => {
    // viem wraps a thrown `fetch` (CORS rejection OR indistinguishable network
    // error, per the Fetch spec) as an `HttpRequestError` with no `status`.
    const result = classifyRpcError(
      new HttpRequestError({
        cause: new TypeError('Failed to fetch'),
        url: 'https://x',
      }),
    );
    expect(result).toMatchObject({ ok: true, corsWarning: true });
  });

  it('falls back to the CORS warning for an unrecognized error', () => {
    const result = classifyRpcError(new Error('something else'));
    expect(result).toMatchObject({ ok: true, corsWarning: true });
  });

  it('falls back to the CORS warning for a non-Error throw', () => {
    const result = classifyRpcError('boom');
    expect(result).toMatchObject({ ok: true, corsWarning: true });
  });

  it('does not mistake a JSON-RPC error envelope for an unreachable host', () => {
    // An `RpcRequestError` means the server answered with a JSON-RPC error — it
    // is reachable. It is not a timeout/http-status, so it falls to the soft
    // path rather than being misreported as `unreachable`.
    const result = classifyRpcError(
      new RpcRequestError({
        body: { method: 'eth_chainId' },
        error: { code: -32601, message: 'method not found' },
        url: 'https://x',
      }),
    );
    expect(result).not.toMatchObject({ reason: 'unreachable' });
  });
});
