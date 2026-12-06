import { createQueryClient } from '@airdrop/react-query';
import { toastError } from './toast';
export const createAppQueryClient = () =>
  createQueryClient({ onError: toastError });
