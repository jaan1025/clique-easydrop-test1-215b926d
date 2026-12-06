import { Link } from '@tanstack/react-router';
import { ProjectIcon } from '@airdrop/icons';

export interface HeaderProps {}

export const Header = () => {
  return (
    <header className="flex h-16 items-center justify-start px-6 sm:h-20">
      <Link to="/">
        <ProjectIcon className="h-[44px] w-[134px]" />
        {/* <Image
          src="/images/project.png"
          alt="Project"
          width={322}
          height={48}
        /> */}
      </Link>
    </header>
  );
};
