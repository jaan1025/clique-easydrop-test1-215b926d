import { toast } from 'sonner';
import { MarkdownViewer } from '@airdrop/markdown';
import { extractErrorMessage } from '@airdrop/shared/errors';
export const toastError = (error: unknown) => {
  if (error)
    toast.error(
      <MarkdownViewer className="toast-md">
        {extractErrorMessage(error)}
      </MarkdownViewer>,
      { duration: 10_000 },
    );
};
export const toastSuccess = (message: string) => {
  toast.success(
    <MarkdownViewer className="toast-md">{message}</MarkdownViewer>,
    { duration: 5_000 },
  );
};
