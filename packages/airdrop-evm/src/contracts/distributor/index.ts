// `distributor` family barrel: the CliqueDistributor pure contract functions +
// ABI. The reads + the on-chain `claim` write + the claim-flow `_extra`
// assembler live in `./functions` (the reads in `./functions/reads`, the claim
// core + assembler in `./functions/claim`); the frozen `_extra` byte encoders
// at the `./strategies` root; query-key slices in `../../query/keys`.
// The other hook families are the distributor's strategy attachments — they live
// under `./strategies/` (`./strategies/transfer`,
// `./strategies/transfer-with-cap`, `./strategies/transfer-or-coin-flip`,
// `./strategies/penalty`, `./strategies/lock`).
export { default as distributorAbi } from './abi';
export {
  getRequiredFee,
  getToken,
  getVault,
  getActive,
  getDynamicRecipient,
  getFeeMode,
  getFixedFee,
  getSingleTierFeeRate,
  getConsumption,
  getConfigurationIds,
  getConfigurationIdAt,
  getStrategies,
  getBatchConfiguration,
  getClaimedTransactionHash,
  claim as distributorClaim,
  prepareEvmDistributorClaim,
  prepareEvmForcedTransferClaim,
  type PreparedEvmDistributorClaim,
} from './functions';
// On-chain batch config → base `Configuration` (+ the penaltyConfigs →
// PenaltyTerms lift). The penalty curve math itself lives in
// `@airdrop/airdrop-base/distributor`.
export {
  resolveConfiguration,
  STRATEGY_KIND_BY_HOOK_TYPE,
} from './strategies/configuration';
export { evmPenaltyTerms } from './strategies/penalty/terms';

export {
  getDistributorDeploymentBlock,
  getAllocationClaimLogs,
  getAllocationClaimState,
} from './functions/claim-history';
