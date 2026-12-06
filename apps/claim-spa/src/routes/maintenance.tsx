import { createFileRoute } from '@tanstack/react-router';
import { PageShell } from '@/components/page-shell';

export const Route = createFileRoute('/maintenance')({ component: Page });

function Page() {
  return (
    <PageShell>
      <div className="container flex flex-1 flex-col items-center justify-center gap-6 text-white sm:gap-12">
        <p className="text-center text-lg text-muted-foreground sm:text-2xl">
          Under maintenance, we will be back soon!
        </p>
      </div>
    </PageShell>
  );
}
