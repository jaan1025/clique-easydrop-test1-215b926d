// TransferWithCapHook react hooks barrel. Hook is the `.useRead` half of the kit
// read skeleton, built over the React-free queryOptions factory in
// `query/transfer-with-cap` (re-exported, unchanged public surface).

export { useTransferCap } from './use-transfer-cap';

export {
  type UseTransferCapParameters,
} from '../../../../../query/distributor/strategies/transfer-with-cap';
