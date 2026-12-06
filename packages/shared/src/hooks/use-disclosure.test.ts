// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';

import { useDisclosure } from './use-disclosure';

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
  return {
    result,
    rerender: () => act(async () => root.render(createElement(Probe))),
  };
};

afterEach(() => {
  roots.splice(0).forEach(root => root.unmount());
});

describe('useDisclosure', () => {
  it('initializes closed by default', async () => {
    const { result } = await renderHook(() => useDisclosure());
    expect(result.current.isOpen).toBe(false);
  });

  it('initializes with the provided state', async () => {
    const { result } = await renderHook(() => useDisclosure(true));
    expect(result.current.isOpen).toBe(true);
  });

  it('onOpen opens', async () => {
    const { result } = await renderHook(() => useDisclosure(false));
    await act(async () => result.current.onOpen());
    expect(result.current.isOpen).toBe(true);
  });

  it('onClose closes', async () => {
    const { result } = await renderHook(() => useDisclosure(true));
    await act(async () => result.current.onClose());
    expect(result.current.isOpen).toBe(false);
  });

  it('onToggle flips both ways', async () => {
    const { result } = await renderHook(() => useDisclosure(false));
    await act(async () => result.current.onToggle());
    expect(result.current.isOpen).toBe(true);
    await act(async () => result.current.onToggle());
    expect(result.current.isOpen).toBe(false);
  });

  it('callbacks are referentially stable and the state object is memoized', async () => {
    const { result, rerender } = await renderHook(() => useDisclosure());
    const first = result.current;
    await rerender();
    // no state change → same memoized object
    expect(result.current).toBe(first);
    await act(async () => result.current.onOpen());
    // state change → new object, same callback identities (usePersistFn)
    expect(result.current).not.toBe(first);
    expect(result.current.onOpen).toBe(first.onOpen);
    expect(result.current.onClose).toBe(first.onClose);
    expect(result.current.onToggle).toBe(first.onToggle);
  });
});
