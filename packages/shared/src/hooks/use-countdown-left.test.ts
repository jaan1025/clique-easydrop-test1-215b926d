// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useCountdownLeft } from './use-countdown-left';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

// Minimal DOM-free-of-deps hook harness: renders the hook in a probe component
// via `react-dom/client` under happy-dom (no @testing-library in this repo).
const roots: Root[] = [];
const renderHook = async <T>(useHook: () => T) => {
  const result = { current: undefined as T };
  const Probe = () => {
    result.current = useHook();
    return null;
  };
  const root = createRoot(document.createElement('div'));
  roots.push(root);
  await act(async () => root.render(createElement(Probe)));
  return { result };
};

const T0 = 1_782_743_397_000;
const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const MINUTE = 60 * 1000;

const tick = (ms: number) => act(async () => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
});

afterEach(() => {
  roots.splice(0).forEach(root => root.unmount());
  vi.useRealTimers();
});

describe('useCountdownLeft', () => {
  it('breaks the remaining time into days/hours/minutes/seconds', async () => {
    const endAt = T0 + DAY + 2 * HOUR + 3 * MINUTE + 4_000 + 500;
    const { result } = await renderHook(() => useCountdownLeft(endAt));
    expect(result.current).toEqual({
      days: 1,
      hours: 2,
      minutes: 3,
      seconds: 4,
      diff: DAY + 2 * HOUR + 3 * MINUTE + 4_500,
    });
  });

  it('ticks down once per second', async () => {
    const endAt = T0 + 10_000;
    const { result } = await renderHook(() => useCountdownLeft(endAt));
    expect(result.current.seconds).toBe(10);
    await tick(1_000);
    expect(result.current.seconds).toBe(9);
    await tick(3_000);
    expect(result.current.seconds).toBe(6);
  });

  it('clamps to zero once the end time is reached and stays there', async () => {
    const endAt = T0 + 2_000;
    const { result } = await renderHook(() => useCountdownLeft(endAt));
    await tick(2_000);
    expect(result.current).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      diff: 0,
    });
    await tick(5_000);
    expect(result.current.diff).toBe(0);
  });

  it('returns zeros for an undefined or past end time', async () => {
    const { result: noEnd } = await renderHook(() =>
      useCountdownLeft(undefined),
    );
    expect(noEnd.current).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      diff: 0,
    });
    const { result: past } = await renderHook(() => useCountdownLeft(T0 - 1));
    expect(past.current.diff).toBe(0);
  });
});
