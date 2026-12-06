import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { describe, expect, it } from 'vitest';

import { createClient } from './create-client';
import { createRequester } from './create-requester';

// Same no-network idiom as create-client.test.ts: a stub adapter drives the
// response. `echoAdapter` reflects the request config back as data so each
// verb's argument mapping is observable; `dataAdapter` returns a fixed body.
const echoAdapter = (
  config: InternalAxiosRequestConfig,
): Promise<AxiosResponse> =>
  Promise.resolve({
    data: {
      url: config.url,
      method: config.method,
      params: config.params,
      body: config.data,
      header: config.headers['x-per-call'],
    },
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
  } as AxiosResponse);

const dataAdapter =
  (data: unknown) =>
  (config: InternalAxiosRequestConfig): Promise<AxiosResponse> =>
    Promise.resolve({
      data,
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    } as AxiosResponse);

const echoRequester = () => {
  const instance = createClient({ baseURL: 'https://x' });
  instance.defaults.adapter = echoAdapter;
  return createRequester(instance);
};

describe('createRequester', () => {
  it('get: sends params and resolves to res.data (never the AxiosResponse)', async () => {
    const requester = echoRequester();
    const res = await requester.get<Record<string, unknown>>('/thing', {
      page: 2,
    });
    expect(res).toEqual({
      url: '/thing',
      method: 'get',
      params: { page: 2 },
      body: undefined,
      header: undefined,
    });
  });

  it('post / put / patch: pass the body through', async () => {
    const requester = echoRequester();
    for (const verb of ['post', 'put', 'patch'] as const) {
      const res = await requester[verb]<Record<string, unknown>>('/thing', {
        name: 'v',
      });
      expect(res).toMatchObject({
        method: verb,
        body: JSON.stringify({ name: 'v' }),
      });
    }
  });

  it('del: maps its data argument into config.data (axios delete signature)', async () => {
    const requester = echoRequester();
    const res = await requester.del<Record<string, unknown>>('/thing', {
      id: 7,
    });
    expect(res).toMatchObject({
      method: 'delete',
      body: JSON.stringify({ id: 7 }),
    });
  });

  it('merges per-call AxiosRequestConfig', async () => {
    const requester = echoRequester();
    const res = await requester.get<Record<string, unknown>>(
      '/thing',
      undefined,
      { headers: { 'x-per-call': 'yes' } },
    );
    expect(res).toMatchObject({ header: 'yes' });
  });

  it('camelCaseResponseData: true camel-cases the response deeply', async () => {
    const instance = createClient({ baseURL: 'https://x' });
    instance.defaults.adapter = dataAdapter({
      claimed_amount: '1',
      nested_list: [{ inner_key: 2 }],
    });
    const requester = createRequester(instance, {
      camelCaseResponseData: true,
    });
    const res = await requester.get('/thing');
    expect(res).toEqual({
      claimedAmount: '1',
      nestedList: [{ innerKey: 2 }],
    });
  });

  it('leaves response keys untouched by default', async () => {
    const instance = createClient({ baseURL: 'https://x' });
    instance.defaults.adapter = dataAdapter({ claimed_amount: '1' });
    const requester = createRequester(instance);
    const res = await requester.get('/thing');
    expect(res).toEqual({ claimed_amount: '1' });
  });
});
