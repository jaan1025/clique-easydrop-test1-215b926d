import { cn } from '@airdrop/ui/utils';
import { PetalLoader } from './petal-loader';

export const LoadingContainer = (props: {
  loading: boolean;
  children: React.ReactNode;
  className?: string;
}) => {
  const { loading, children, className } = props;

  if (loading) {
    return (
      <div className={cn('relative')}>
        <div className={cn('opacity-0', className)}>{children}</div>
        <div
          className={cn(
            'absolute inset-0 items-center justify-center',
            loading ? 'flex' : 'hidden',
          )}
        >
          <PetalLoader className="size-4" />
        </div>
      </div>
    );
  }

  return <div className={cn(className)}>{children}</div>;
};
