import { Header } from './header';
import { Footer } from './footer';
import { Banner } from './banner';

export function PageShell({
  children,
  showBanner = false,
}: {
  children: React.ReactNode;
  showBanner?: boolean;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      {showBanner && <Banner />}
      <main className="flex flex-1 flex-col">{children}</main>
      <Footer />
    </div>
  );
}
