import { cn } from '@airdrop/ui/utils';
import { formatDate } from '@airdrop/shared/utils/format-date';
import { TextDivider } from './text-divider';

type ClaimBeginTextProps = {
  timestamp?: number;
  timeText?: string;
  className?: string;
  children?: React.ReactNode;
};

export const ClaimBeginText = (props: ClaimBeginTextProps) => {
  const { timestamp, timeText, className, children } = props;

  const time = timestamp
    ? formatDate(timestamp, {
        formatter: 'MMMM DD',
      })
    : timeText
      ? timeText
      : 'SOON';

  const content = children || `CLAIM BEGINS ${time} 🎉`;

  return (
    <TextDivider className={cn('gap-2', className)}>{content}</TextDivider>
  );
};
