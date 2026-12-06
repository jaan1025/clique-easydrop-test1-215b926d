'use client';

import { GeneralDialog } from './general-dialog';
import { LoadingButton } from './loading-button';
import { Button } from '@airdrop/ui/button';
import { MarkdownViewer } from '@airdrop/markdown';
import { useMemo, useState } from 'react';
import { useInView } from 'react-intersection-observer';
import { useUpdateEffect } from 'react-use';

export interface TosDialogProps {
  open: boolean;
  pending?: boolean;

  tosContent: string;

  airdropTermsOfServiceLink?: string;
  termsOfServiceLink?: string;
  privacyPolicyLink?: string;

  onClose?: () => void;
  onCancel?: () => void;
  onConfirm?: () => void;
}

export const ToSDialog = (props: TosDialogProps) => {
  const {
    open,
    pending,

    tosContent = '',

    airdropTermsOfServiceLink,
    termsOfServiceLink,
    privacyPolicyLink,

    onClose,
    onCancel,
    onConfirm,
  } = props;

  const { ref, inView } = useInView();

  const [confirmEnabled, setConfirmEnabled] = useState(false);

  const acceptItems = useMemo(() => {
    const items = [];
    if (airdropTermsOfServiceLink) {
      items.push({
        label: 'Airdrop Terms of Service',
        link: airdropTermsOfServiceLink,
      });
    }
    if (termsOfServiceLink) {
      items.push({
        label: 'Terms of Service',
        link: termsOfServiceLink,
      });
    }
    if (privacyPolicyLink) {
      items.push({
        label: 'Privacy Policy',
        link: privacyPolicyLink,
      });
    }
    return items;
  }, [airdropTermsOfServiceLink, termsOfServiceLink, privacyPolicyLink]);

  useUpdateEffect(() => {
    if (confirmEnabled) return;
    setConfirmEnabled(inView);
  }, [inView]);

  return (
    <GeneralDialog
      open={open}
      onClose={onClose}
      title="Terms of Service"
      footer={
        <div className="grid w-full grid-cols-1 flex-col items-stretch gap-3 sm:grid-cols-2">
          <LoadingButton
            disabled={!confirmEnabled}
            loading={pending}
            onClick={onConfirm}
            className="order-1 sm:order-2"
          >
            Accept
          </LoadingButton>
          <Button
            variant="outline"
            onClick={onCancel}
            className="order-2 sm:order-1"
          >
            Cancel
          </Button>
        </div>
      }
    >
      <div className="stack gap-4">
        <div className="max-h-[calc(100dvh-500px)] overflow-y-auto rounded border p-4 sm:max-h-[calc(100dvh-400px)]">
          <MarkdownViewer className="w-full">{tosContent}</MarkdownViewer>
          <div ref={ref} />
        </div>

        {acceptItems?.length ? (
          <MarkdownViewer
            className="text-xs"
            styles={{
              a: {
                textDecoration: 'none',
                color: 'var(--primary)',
              },
            }}
          >
            {`By clicking accept, you hereby acknowledge that you have read and accept the ${acceptItems.map(item => `[${item.label}](${item.link})`).join(' and ')}.`}
          </MarkdownViewer>
        ) : null}
      </div>
    </GeneralDialog>
  );
};
