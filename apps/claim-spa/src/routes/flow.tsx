import { createFileRoute } from '@tanstack/react-router';
import { Providers } from '@/providers/providers';
import { Global } from '@/components/global';
import { PageShell } from '@/components/page-shell';
import { FlowScreen } from '@/features/flow/flow-screen';
export const Route = createFileRoute('/flow')({
  ssr: false,
  component: FlowPage,
});
function FlowPage() {
  return (
    <Providers>
      <Global>
        <PageShell showBanner>
          <FlowScreen />
        </PageShell>
      </Global>
    </Providers>
  );
}
