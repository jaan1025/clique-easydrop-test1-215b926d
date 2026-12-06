import { MarkdownViewer } from '@airdrop/markdown';
import { cn } from '@airdrop/ui/utils';
import { isString } from 'es-toolkit/predicate';
import type { ReactNode } from 'react';

export interface StepContainerProps {
  logo?: ReactNode;
  title?: ReactNode;
  description?: ReactNode;

  children: ReactNode;
  className?: string;
}

export const StepContainer = (props: StepContainerProps) => {
  const { logo, title, description, children, className } = props;

  return (
    <div className={cn('stack', className)}>
      {logo ? <div className="mb-2 self-center">{logo}</div> : null}

      <div>
        {isString(title) ? (
          <p className="text-center text-2xl leading-tight font-semibold sm:text-3xl">
            {title}
          </p>
        ) : (
          title
        )}
      </div>

      {description && (
        <div className="mt-4">
          {isString(description) ? (
            <MarkdownViewer
              className="text-center text-sm text-muted-foreground"
              styles={{
                p: {
                  margin: 0,
                },
              }}
            >
              {description}
            </MarkdownViewer>
          ) : (
            description
          )}
        </div>
      )}

      <div className="mt-6">{children}</div>
    </div>
  );
};
