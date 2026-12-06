import { config } from '@airdrop/eslint-config/react-internal';

export default [
  ...config,
  {
    ignores: ['src/routeTree.gen.ts', 'dist/**', '.output/**', '.tanstack/**'],
  },
];
