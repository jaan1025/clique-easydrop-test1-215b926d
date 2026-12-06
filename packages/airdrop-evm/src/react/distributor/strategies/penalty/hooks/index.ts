// LinearPenaltyHook react hooks barrel. Hook is the `.useRead` half of the kit
// read skeleton, built over the React-free queryOptions factory in
// `query/distributor/strategies/penalty` (re-exported, unchanged public surface).

export { usePenaltyConfig } from './use-penalty-config';

export {
  type UsePenaltyConfigParameters,
} from '../../../../../query/distributor/strategies/penalty';
