import { expect, it, vi } from 'vitest';
import { withAbort } from './with-abort';

it('does not start an already canceled operation', async () => {
  const run = vi.fn();
  await expect(
    withAbort(run, AbortSignal.abort(new Error('canceled'))),
  ).rejects.toThrow('canceled');
  expect(run).not.toHaveBeenCalled();
});

it('rejects immediately while the underlying operation stays pending, and handles late rejection', async () => {
  const controller = new AbortController();
  let reject!: (error: Error) => void;
  const source = new Promise<string>((_, no) => {
    reject = no;
  });
  const result = withAbort(() => source, controller.signal);
  const rejected = expect(result).rejects.toThrow('canceled');
  controller.abort(new Error('canceled'));
  await rejected;
  reject(new Error('wallet rejected later'));
  await Promise.resolve();
});

it('removes its listener after normal completion or a synchronous failure', async () => {
  const signal = new AbortController().signal;
  const remove = vi.spyOn(signal, 'removeEventListener');
  await expect(withAbort(async () => 'signature', signal)).resolves.toBe(
    'signature',
  );
  await expect(
    withAbort(() => {
      throw new Error('failed');
    }, signal),
  ).rejects.toThrow('failed');
  expect(remove).toHaveBeenCalledTimes(2);
});
