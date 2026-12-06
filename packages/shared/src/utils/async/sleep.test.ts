import { describe, expect, it, vi } from 'vitest';
import { sleep } from './sleep';

describe('sleep', () => {
  it('resolves after the duration', async () => {
    await expect(sleep(1)).resolves.toBeUndefined();
  });

  it('rejects "aborted" immediately on a pre-aborted signal', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(sleep(1, { signal: controller.signal })).rejects.toThrow(
      /^aborted$/,
    );
  });

  it('rejects "aborted" promptly on a mid-sleep abort', async () => {
    const controller = new AbortController();
    const pending = sleep(60_000, { signal: controller.signal });
    const rejection = expect(pending).rejects.toThrow(/^aborted$/);
    controller.abort();
    await rejection;
  });

  it('detaches its abort listener on normal resolution — repeated sleeps on one signal do not accumulate listeners', async () => {
    // The leak this pins: pollers call `sleep(interval, { signal })` in a loop
    // with the SAME long-lived signal (e.g. the SquadsX execution poll, up to
    // 1440 iterations); `{ once: true }` only self-removes when abort fires.
    const controller = new AbortController();
    const addSpy = vi.spyOn(controller.signal, 'addEventListener');
    const removeSpy = vi.spyOn(controller.signal, 'removeEventListener');

    for (let i = 0; i < 3; i += 1) {
      await sleep(1, { signal: controller.signal });
    }

    const added = addSpy.mock.calls.filter(([type]) => type === 'abort');
    expect(added).toHaveLength(3);
    // Every attached handler was detached again — the exact same references.
    const removed = removeSpy.mock.calls.filter(([type]) => type === 'abort');
    expect(removed.map(([, handler]) => handler)).toEqual(
      added.map(([, handler]) => handler),
    );
  });
});
