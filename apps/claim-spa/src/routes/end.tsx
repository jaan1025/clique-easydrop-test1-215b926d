import { createFileRoute } from '@tanstack/react-router';
import { PageShell } from '@/components/page-shell';

export const Route = createFileRoute('/end')({ component: Page });

function Page() {
  return (
    <PageShell>
      <div className="container flex flex-1 flex-col items-center justify-center gap-6 text-white sm:gap-12">
        <p className="text-center text-lg text-muted-foreground sm:text-2xl">
          The site is now closed.
        </p>
      </div>
    </PageShell>
  );
}
