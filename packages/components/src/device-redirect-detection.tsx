'use client';

import { useDeviceDetection } from '@airdrop/shared/hooks';
import { useEffect, useLayoutEffect, useState } from 'react';

interface DeviceRedirectDetectionProps {
  children: React.ReactNode;
  pathnames?: string[];
  basePath?: string;
}

export const DeviceRedirectDetection = (
  props: DeviceRedirectDetectionProps,
) => {
  const { children, pathnames, basePath = '/' } = props;
  const { isMobile, isTablet, isDesktop, isLoading } = useDeviceDetection();
  const pathname =
    typeof window === 'undefined' ? '' : window.location.pathname;
  const base = basePath.replace(/\/+$/, '');
  const desktopOnlyPath = `${base}/desktop-only`;

  const [isRedirecting, setIsRedirecting] = useState(false);

  useEffect(() => {
    setIsRedirecting(false);
  }, [pathname]);

  useLayoutEffect(() => {
    if (isLoading) {
      return;
    }

    // If user is on mobile and not already on the pc-only page, redirect them
    if (
      (isMobile || isTablet) &&
      pathnames?.some(path => pathname === `${base}${path}`)
    ) {
      setIsRedirecting(true);
      window.location.replace(desktopOnlyPath);
      return;
    }

    // If user is on desktop and on the pc-only page, redirect them to home
    if (isDesktop && pathname === desktopOnlyPath) {
      setIsRedirecting(true);
      window.location.replace(`${base}/`);
      return;
    }
  }, [
    isMobile,
    isTablet,
    isDesktop,
    isLoading,
    pathname,
    pathnames,
    base,
    desktopOnlyPath,
  ]);

  if (isLoading || isRedirecting) {
    return null;
  }

  return children;
};
