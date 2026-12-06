// @vitest-environment happy-dom
import { useDeviceDetection } from '@airdrop/shared/hooks';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';

import { DeviceRedirectDetection } from './device-redirect-detection';

vi.mock('@airdrop/shared/hooks', () => ({ useDeviceDetection: vi.fn() }));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  vi.restoreAllMocks();
});

it.each([
  {
    pathname: '/claims/example/flow',
    basePath: '/claims/example/',
    mobile: true,
    destination: '/claims/example/desktop-only',
  },
  {
    pathname: '/claims/example/desktop-only',
    basePath: '/claims/example/',
    mobile: false,
    destination: '/claims/example/',
  },
  {
    pathname: '/desktop-only',
    basePath: undefined,
    mobile: false,
    destination: '/',
  },
])(
  'redirects $pathname to $destination',
  async ({ pathname, basePath, mobile, destination }) => {
    window.history.replaceState(null, '', pathname);
    const replace = vi
      .spyOn(window.location, 'replace')
      .mockReturnValue(undefined);
    vi.mocked(useDeviceDetection).mockReturnValue({
      isMobile: mobile,
      isTablet: false,
      isDesktop: !mobile,
      isLoading: false,
    });
    const root = createRoot(document.createElement('div'));

    try {
      await act(async () => {
        root.render(
          // eslint-disable-next-line react/no-children-prop -- The declared prop is required by createElement's type signature.
          createElement(DeviceRedirectDetection, {
            basePath,
            children: null,
            pathnames: mobile ? ['/flow'] : undefined,
          }),
        );
      });
      expect(replace).toHaveBeenCalledOnce();
      expect(replace).toHaveBeenCalledWith(destination);
    } finally {
      await act(async () => root.unmount());
    }
  },
);
