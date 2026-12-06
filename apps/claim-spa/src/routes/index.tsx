import { createFileRoute, Link } from '@tanstack/react-router';
import { Button } from '@airdrop/ui/button';
import { PageShell } from '@/components/page-shell';
export const Route = createFileRoute('/')({ component: Home });
function Home() {
  return (
    <PageShell>
      <section className="container stack max-w-full flex-1 items-center justify-center py-20">
        <p className="mt-4 text-center text-4xl leading-tight font-medium sm:text-7xl">
          Claim the Airdrop
        </p>
        <p className="opacity-60">Get your exclusive rewards now</p>
        <Button className="mt-6 w-full sm:max-w-40" asChild>
          <Link to="/flow">Enter</Link>
        </Button>
      </section>
    </PageShell>
  );
}
