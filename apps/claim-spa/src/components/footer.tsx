import { PoweredByClique } from '@airdrop/components';
import { legalLinks, projectName } from '@/configs';
import { cn } from '@airdrop/ui/utils';

export interface FooterProps {
  className?: string;
  iconClassName?: string;
}

export const Footer = (props: FooterProps) => {
  const { className, iconClassName } = props;

  const partnerName = projectName || 'Company';

  const linkItems = [
    {
      label: 'Privacy Policy',
      href: legalLinks.privacyPolicy,
    },
    {
      label: 'Airdrop Terms of Service',
      href: legalLinks.airdropTermsOfService,
    },
    {
      label: 'General Terms of Service',
      href: legalLinks.termsOfService,
    },
  ].filter((link): link is { label: string; href: string } => !!link.href);

  return (
    <footer className={cn('stack gap-6 px-4 py-8 sm:border-t', className)}>
      <PoweredByClique
        iconClassName={cn('w-20 h-5.5 text-foreground', iconClassName)}
        className="w-fit"
      />
      <div className="h-[1px] w-full bg-border sm:hidden" />
      <div className="flex flex-col justify-between gap-y-3 sm:flex-row">
        <p className="order-2 sm:order-1">
          © {new Date().getFullYear()} {partnerName}. All rights reserved.
        </p>
        {linkItems.length ? (
          <div className="order-1 flex flex-wrap gap-x-6 gap-y-3 sm:order-2">
            {linkItems.map(link => (
              <a
                key={link.href}
                target="_blank"
                rel="noreferrer"
                href={link.href}
                className="underline"
              >
                {link.label}
              </a>
            ))}
          </div>
        ) : null}
      </div>
    </footer>
  );
};
