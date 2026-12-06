// signing sub-barrel (internal) — the pure EVM signing-scheme MECHANISM library.
// Mechanisms only: the EIP-1271 on-chain approval poll — a smart account (a Safe)
// signs a message by executing SignMessageLib, so a raw `signMessageAsync` hangs
// or echoes `0x`; validity is read from the verifier contract instead. Wallet
// arms (`../wallets/`) select which mechanism to drive per kind; mechanisms
// NEVER import `wallets/`. React/wagmi wiring lives in src/react/use-message-signer.ts.
export {
  isEip1271MessageApproved,
  waitForEip1271MessageApproval,
  type Eip1271MessageProbeParams,
  type WaitForEip1271MessageApprovalParams,
} from './eip1271-message-approval';
