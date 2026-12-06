import type { AxiosInstance, AxiosRequestConfig } from 'axios';

import { camelCaseDeep } from '../utils/case-deep';

// Template-local data-shaped verb facade over an axios instance (carried over
// from the old `@airdrop/shared` request util). Wraps any instance —
// typically one built by `createClient` — and narrows each verb to
// "resolve with `res.data`", plus an optional deep camelCase of the response.
// It stays policy-free like `createClient`: no auth headers, no error mapping.

export interface Requester {
  get: <T = unknown>(
    url: string,
    params?: unknown,
    config?: AxiosRequestConfig,
  ) => Promise<T>;
  post: <T = unknown>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ) => Promise<T>;
  put: <T = unknown>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ) => Promise<T>;
  patch: <T = unknown>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ) => Promise<T>;
  del: <T = unknown>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ) => Promise<T>;
}

export interface CreateRequesterOptions {
  camelCaseResponseData?: boolean;
}

export const createRequester = (
  instance: AxiosInstance,
  options?: CreateRequesterOptions,
): Requester => {
  const { camelCaseResponseData = false } = options || {};

  const processResponse = <T>(data: T): T =>
    camelCaseResponseData ? camelCaseDeep(data) : data;

  return {
    get: async <T = unknown>(
      url: string,
      params?: unknown,
      config?: AxiosRequestConfig,
    ): Promise<T> => {
      const res = await instance.get<T>(url, { params, ...(config || {}) });
      return processResponse(res.data);
    },
    post: async <T = unknown>(
      url: string,
      data?: unknown,
      config?: AxiosRequestConfig,
    ): Promise<T> => {
      const res = await instance.post<T>(url, data, config);
      return processResponse(res.data);
    },
    put: async <T = unknown>(
      url: string,
      data?: unknown,
      config?: AxiosRequestConfig,
    ): Promise<T> => {
      const res = await instance.put<T>(url, data, config);
      return processResponse(res.data);
    },
    patch: async <T = unknown>(
      url: string,
      data?: unknown,
      config?: AxiosRequestConfig,
    ): Promise<T> => {
      const res = await instance.patch<T>(url, data, config);
      return processResponse(res.data);
    },
    del: async <T = unknown>(
      url: string,
      data?: unknown,
      config?: AxiosRequestConfig,
    ): Promise<T> => {
      const res = await instance.delete<T>(url, { data, ...(config || {}) });
      return processResponse(res.data);
    },
  };
};
