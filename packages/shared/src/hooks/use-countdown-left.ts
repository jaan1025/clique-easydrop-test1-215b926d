import { useTimeLeft, type TimeLeft } from './use-time-left';

// Template-local countdown alias (carried over from the old `@airdrop/shared`):
// time remaining until `endAt` (epoch ms), zeros once reached or when absent.
// Rebuilt as a thin delegation to `useTimeLeft` — identical return shape.
// Divergence from the old hook: values are real from the FIRST render
// (`useNow` seeds with `Date.now()`), where the old one rendered zeros until
// its effect ran.
export const useCountdownLeft = (endAt: number | undefined): TimeLeft =>
  useTimeLeft(endAt);
