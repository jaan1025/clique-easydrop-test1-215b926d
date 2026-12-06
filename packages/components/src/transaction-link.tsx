export const TransactionLink = ({ href }: { href: string }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className="flex items-center justify-center gap-1.5 border-t p-3 text-sm text-black/60 transition-colors hover:text-black"
  >
    View Transaction on Explorer &gt;
  </a>
);
