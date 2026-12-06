import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@airdrop/ui/dialog';
import { cn } from '@airdrop/ui/utils';

export interface GeneralDialogProps {
  open: boolean;
  onClose?: () => void;

  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;

  footer?: React.ReactNode;

  size?: 'sm' | 'default' | 'lg' | 'xl' | 'full';

  contentClassName?: string;
  headerClassName?: string;
}

export const GeneralDialog = (props: GeneralDialogProps) => {
  const {
    open,
    onClose,
    title,
    description,
    children,
    footer,
    size = 'default',
    contentClassName,
    headerClassName,
  } = props;
  return (
    <Dialog
      open={open}
      onOpenChange={_open => {
        if (!_open) {
          onClose?.();
        }
      }}
    >
      <DialogContent
        className={cn(
          'p-0 gap-0',
          {
            'sm:max-w-sm': size === 'sm',
            'sm:max-w-md': size === 'default',
            'sm:max-w-lg': size === 'lg',
            'sm:max-w-xl': size === 'xl',
            'sm:max-w-full': size === 'full',
          },
          contentClassName,
        )}
        onInteractOutside={e => e.preventDefault()}
      >
        <DialogHeader className={cn('p-6 border-b', headerClassName)}>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription
            className={cn({
              hidden: !description,
            })}
          >
            {description}
          </DialogDescription>
        </DialogHeader>
        <div className="min-w-0 px-6 py-6">{children}</div>
        {footer && <DialogFooter className="p-6 pt-0">{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
};
