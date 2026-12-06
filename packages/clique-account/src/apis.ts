import { get, post } from './request';

interface SignInResponse {
  jwtToken: string;
  expiredAt: number;
}

export const signInWithEVM = async (params: {
  address: string;
  signature: string;
  chainId: number;
}) => {
  return post<SignInResponse>('/account/login', params);
};

export const signInWithSocial = async (params: {
  twitterAccessToken?: string;
  discordAccessToken?: string;
  googleAccessToken?: string;
}) => {
  return post<SignInResponse>('/account/connect', params);
};

export const getAccountInfo = async () => {
  return get<{
    walletAddress: string;
    allocation?: {
      total: string;
      detail: {
        [key: string]: string;
      };
    };
    privadoUserNullifier?: string;
    txHash?: string;
  }>('/account');
};

export const updateAccountInfo = async (params: {
  address?: `0x${string}`;
  signature?: string;
  chainId?: number;
  privadoSessionId?: string;
  txHash?: string;
  walletAddress?: string;
}) => {
  return post('/account', params);
};
