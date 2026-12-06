import {
  QueryClient,
  MutationObserver,
  type UseMutationOptions,
} from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import type { AppConf } from '../../../model';
import type { PatchAppConfParams } from '../../../actions/admin/app-conf';
import { acsKeys } from '../../../query/keys';
import { useUpdateAppConf } from './use-update-app-conf';

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  capture: vi.fn(),
  invalidate: vi.fn(),
}));
vi.mock('../../use-acs-config', () => ({
  useAdminClient: () => ({ kind: 'admin', request: mocks.request }),
}));
vi.mock('@tanstack/react-query', async original => ({
  ...(await original<typeof import('@tanstack/react-query')>()),
  useMutation: (options: unknown) => mocks.capture(options),
  useQueryClient: () => ({ invalidateQueries: mocks.invalidate }),
}));

it('invalidates each submitted app when writes complete in reverse order', async () => {
  const pending = new Map<string, (value: AppConf) => void>();
  mocks.request.mockImplementation(
    (path: string) =>
      new Promise<AppConf>(resolve => pending.set(path, resolve)),
  );
  const onSuccess = vi.fn();
  useUpdateAppConf({ mutation: { onSuccess } });
  const options = mocks.capture.mock.calls[0]![0] as UseMutationOptions<
    AppConf,
    Error,
    PatchAppConfParams
  >;
  const cache = new QueryClient();
  const observer = new MutationObserver(cache, options);
  const first = observer.mutate({ appId: 'a', ops: [], migrationVersion: 1 });
  const second = observer.mutate({ appId: 'b', ops: [], migrationVersion: 1 });
  await vi.waitFor(() => expect(pending.size).toBe(2));
  pending.get('/admin/app_conf/b')!({} as AppConf);
  await second;
  pending.get('/admin/app_conf/a')!({} as AppConf);
  await first;
  expect(mocks.invalidate.mock.calls).toEqual([
    [{ queryKey: acsKeys.admin.appConf('b') }],
    [{ queryKey: acsKeys.admin.appConf('a') }],
  ]);
  expect(onSuccess).toHaveBeenCalledTimes(2);
  cache.clear();
});
