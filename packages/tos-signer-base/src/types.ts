export interface PreparedTerms {
  scope: string;
  content: string;
  message: string;
}

/** The signer must execute for this account and network, or reject. */
export interface MessageSigner {
  account: string;
  network: string;
  sign: (message: string, options: { signal: AbortSignal }) => Promise<string>;
}

export interface TermsSigningRequest {
  terms: PreparedTerms;
  signer: MessageSigner;
  skipDialog?: boolean;
}

export type TermsSigningState =
  | { phase: 'idle' }
  | { phase: 'prompting' | 'signing'; content: string; requestId: number };

export interface SignatureCache {
  getItem: (key: string) => string | undefined;
  setItem: (key: string, signature: string) => void;
}
