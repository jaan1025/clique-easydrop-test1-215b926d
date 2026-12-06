import { createRouter } from '@tanstack/react-router';
import { siteBasePath } from '@/configs/site-base-path';
import { routeTree } from './routeTree.gen';

export function getRouter() {
  return createRouter({
    routeTree,
    basepath: siteBasePath,
    scrollRestoration: true,
  });
}
declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
