import { useRouterState } from '@tanstack/react-router';
import { socialLinks } from '@/configs';

export interface BannerProps {}

export const Banner = () => {
  const discordLink = socialLinks.discord;

  const pathname = useRouterState({ select: state => state.location.pathname });
  if (pathname === '/') {
    return null;
  }

  return (
    <div className="flex min-h-12 items-center justify-center bg-primary/15 text-primary">
      <div className="px-4 py-2 text-sm leading-tight">
        Please visit our{' '}
        <a
          href={discordLink}
          target="_blank"
          rel="noreferrer"
          className="font-bold underline"
        >
          Discord
        </a>{' '}
        if you have any questions or need further support.
      </div>
    </div>
  );
};
