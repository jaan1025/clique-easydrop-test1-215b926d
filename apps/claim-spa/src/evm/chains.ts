import {
  arbitrum,
  avalanche,
  base,
  baseSepolia,
  bsc,
  bscTestnet,
  mainnet,
  optimism,
  polygon,
  sepolia,
} from 'viem/chains';
import { fallback, http, type Transport } from 'viem';

export const EVM_CHAINS = [
  mainnet,
  sepolia,
  base,
  baseSepolia,
  bsc,
  bscTestnet,
  polygon,
  arbitrum,
  optimism,
  avalanche,
] as const;

export const EVM_TRANSPORTS = {
  [mainnet.id]: fallback([
    http('https://ethereum-rpc.publicnode.com'),
    http('https://eth.drpc.org'),
    http('https://public.1rpc.io/eth'),
  ]),
  [sepolia.id]: fallback([
    http('https://ethereum-sepolia-rpc.publicnode.com'),
    http('https://public.1rpc.io/sepolia'),
  ]),
  [base.id]: fallback([
    http('https://base-rpc.publicnode.com'),
    http('https://base.drpc.org'),
    http('https://mainnet.base.org'),
  ]),
  [baseSepolia.id]: fallback([
    http('https://base-sepolia-rpc.publicnode.com'),
    http('https://sepolia.base.org'),
  ]),
  [bsc.id]: fallback([
    http('https://bsc-rpc.publicnode.com'),
    http('https://bsc-dataseed.bnbchain.org'),
    http('https://public.1rpc.io/bnb'),
  ]),
  [bscTestnet.id]: fallback([
    http('https://bsc-testnet-rpc.publicnode.com'),
    http('https://bsc-testnet.drpc.org'),
  ]),
  [polygon.id]: fallback([
    http('https://polygon-bor-rpc.publicnode.com'),
    http('https://polygon.drpc.org'),
    http('https://public.1rpc.io/matic'),
  ]),
  [arbitrum.id]: fallback([
    http('https://arbitrum-one-rpc.publicnode.com'),
    http('https://arbitrum.drpc.org'),
    http('https://arb1.arbitrum.io/rpc'),
  ]),
  [optimism.id]: fallback([
    http('https://optimism-rpc.publicnode.com'),
    http('https://optimism.drpc.org'),
    http('https://mainnet.optimism.io'),
  ]),
  [avalanche.id]: fallback([
    http('https://avalanche-c-chain-rpc.publicnode.com'),
    http('https://avalanche.drpc.org'),
    http('https://api.avax.network/ext/bc/C/rpc'),
  ]),
} satisfies Record<(typeof EVM_CHAINS)[number]['id'], Transport>;

export const getSupportedEvmChain = (chainId: number | string) =>
  EVM_CHAINS.find(chain => String(chain.id) === String(chainId));
