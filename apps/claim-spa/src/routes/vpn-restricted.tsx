import { createFileRoute } from '@tanstack/react-router';
import { Button } from '@airdrop/ui/button';
import { PageShell } from '@/components/page-shell';
import { siteBasePath } from '@/configs/site-base-path';

export const Route = createFileRoute('/vpn-restricted')({ component: Page });

function Page() {
  return (
    <PageShell>
      <div className="flex flex-1 flex-col items-center justify-center bg-[url('/images/map.svg')] dark:bg-none bg-cover bg-top bg-no-repeat">
        <div className="container flex flex-col items-center justify-center gap-6">
          <div className="stack">
            <p className="text-center text-2xl font-semibold">Restricted</p>
            <p className="mt-3 text-center text-sm text-muted-foreground">
              We have detected that you may be using a VPN. Please disable your
              VPN and return to the site by clicking the button below.
            </p>
          </div>
          <Button
            onClick={() => {
              window.location.href = siteBasePath;
            }}
            className="w-full sm:w-auto sm:comfortable-button"
          >
            Back
          </Button>
        </div>
      </div>
    </PageShell>
  );
}
