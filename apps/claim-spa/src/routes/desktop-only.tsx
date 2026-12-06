import { createFileRoute } from '@tanstack/react-router';
import { DeviceRedirectDetection } from '@airdrop/components';
import { PageShell } from '@/components/page-shell';
import { siteBasePath } from '@/configs/site-base-path';

export const Route = createFileRoute('/desktop-only')({ component: Page });

function Page() {
  return (
    <PageShell>
      <DeviceRedirectDetection basePath={siteBasePath}>
        <div className="relative stack max-w-full flex-1 gap-6 sm:gap-0 sm:pb-0">
          <p className="z-10 mt-20 px-4 text-center text-2xl font-medium">
            The site is not available on mobile devices. For the full
            experience, please use the desktop version.
          </p>
        </div>
      </DeviceRedirectDetection>
    </PageShell>
  );
}
