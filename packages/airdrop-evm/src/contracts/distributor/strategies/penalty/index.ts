// `penalty` family barrel: the LinearPenaltyHook ABI + the penalty
// window read + its `PenaltyTerms` lift. The curve math lives in
// `@airdrop/airdrop-base/distributor` (`evmPenaltyAmount`).
export { default as linearPenaltyHookAbi } from './abi';
export { getPenaltyConfig } from './functions';
export { evmPenaltyTerms } from './terms';
