/** App-provided consent surface rendered by TermsSigningProvider. */
export interface ToSDialogProps {
  open: boolean;
  pending?: boolean;
  tosContent: string;
  onCancel?: () => void;
  onConfirm?: () => void;
}
