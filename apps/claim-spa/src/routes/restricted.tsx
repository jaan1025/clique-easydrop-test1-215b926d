import { createFileRoute } from '@tanstack/react-router';
import { PageShell } from '@/components/page-shell';

export const Route = createFileRoute('/restricted')({ component: Page });

function Page() {
  return (
    <PageShell>
      <div className="flex flex-1 flex-col items-center justify-center bg-[url('/images/map.svg')] dark:bg-none bg-cover bg-top bg-no-repeat">
        <div className="container flex flex-col items-center justify-center gap-6">
          <div className="stack">
            <p className="text-center text-2xl font-semibold">Not Available</p>
            <p className="mt-3 text-center text-sm text-muted-foreground">
              This site is not available in your region.
            </p>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
