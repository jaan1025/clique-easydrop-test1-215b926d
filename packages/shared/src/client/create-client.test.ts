import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { describe, expect, it, vi } from 'vitest'

import { createClient } from './create-client'

// A stub adapter lets us drive responses without any network. `respond` builds a
// minimal AxiosResponse; `fail` rejects with an arbitrary error.
const okAdapter =
  (status = 200, data: unknown = {}) =>
  (config: InternalAxiosRequestConfig): Promise<AxiosResponse> =>
    Promise.resolve({
      data,
      status,
      statusText: 'OK',
      headers: {},
      config,
    } as AxiosResponse)

const errorAdapter = (error: unknown) => () => Promise.reject(error)

describe('createClient', () => {
  it('applies baseURL, static headers, and timeout', () => {
    const client = createClient({
      baseURL: 'https://api.example.com',
      headers: { 'x-static': 'yes' },
      timeoutMs: 1234,
    })
    expect(client.defaults.baseURL).toBe('https://api.example.com')
    expect(client.defaults.timeout).toBe(1234)
    expect(client.defaults.headers['x-static']).toBe('yes')
  })

  it('defaults the timeout to 30000', () => {
    const client = createClient({ baseURL: 'https://x' })
    expect(client.defaults.timeout).toBe(30000)
  })

  it('runs the injected request interceptor (the only header-injection point)', async () => {
    const onRequest = vi.fn((config: InternalAxiosRequestConfig) => {
      config.headers.set('clq-jwt', 'token-123')
      return config
    })
    const client = createClient({ baseURL: 'https://x', onRequest })
    client.defaults.adapter = okAdapter(200, { ok: true })

    const res = await client.get('/thing')
    expect(onRequest).toHaveBeenCalledOnce()
    expect(res.config.headers.get('clq-jwt')).toBe('token-123')
  })

  it('routes response errors through the injected onResponseError mapper', async () => {
    const onResponseError = vi.fn(() =>
      Promise.reject(new Error('mapped message')),
    )
    const client = createClient({
      baseURL: 'https://x',
      onResponseError,
    })
    client.defaults.adapter = errorAdapter(new Error('raw axios error'))

    await expect(client.get('/boom')).rejects.toThrow('mapped message')
    expect(onResponseError).toHaveBeenCalledOnce()
  })

  it('does not register interceptors when none are injected (policy-free)', async () => {
    const client = createClient({ baseURL: 'https://x' })
    client.defaults.adapter = okAdapter(200, { value: 1 })
    const res = await client.get('/thing')
    expect(res.data).toEqual({ value: 1 })
    // no clq-app-id / clq-jwt grammar baked in
    expect(client.defaults.headers['clq-app-id']).toBeUndefined()
  })
})
