import { ToSDialog as ToSDialogBase } from '@airdrop/components';
import { type ToSDialogProps } from '@airdrop/tos-signer-base';
import { legalLinks } from '@/configs';

/** App legal links and presentation for the shared signing provider. */
export const ToSDialog = (props: ToSDialogProps) => {
  const { open, pending, tosContent, onCancel, onConfirm } = props;

  return (
    <ToSDialogBase
      open={open}
      pending={pending}
      tosContent={tosContent}
      airdropTermsOfServiceLink={legalLinks.airdropTermsOfService}
      privacyPolicyLink={legalLinks.privacyPolicy}
      onClose={onCancel}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
};
