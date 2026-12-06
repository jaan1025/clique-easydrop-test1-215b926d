// @vitest-environment happy-dom
import { act, createElement, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { TermsSigningProvider, useTermsSigning } from './provider';
import type { ToSDialogProps } from './dialog';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
const roots: Root[] = [];
afterEach(async () => {
  await act(async () => roots.splice(0).forEach(root => root.unmount()));
  localStorage.clear();
});

it('connects consumers to their own dialog and cancels on provider unmount in StrictMode', async () => {
  let signing!: ReturnType<typeof useTermsSigning>;
  let dialog!: ToSDialogProps;
  const Probe = () => {
    signing = useTermsSigning();
    return null;
  };
  const Dialog = (props: ToSDialogProps) => {
    dialog = props;
    return createElement('div', null, props.tosContent);
  };
  const root = createRoot(document.createElement('div'));
  roots.push(root);
  const props = { Dialog, children: createElement(Probe) };
  await act(async () =>
    root.render(
      createElement(
        StrictMode,
        null,
        createElement(TermsSigningProvider, props),
      ),
    ),
  );
  const sign = vi.fn(async () => '0x');
  const request = {
    terms: { scope: 'provider-test', content: 'Terms', message: 'Accept' },
    signer: { account: 'wallet', network: 'eip155:1', sign },
  };
  let first!: Promise<string>;
  await act(async () => {
    first = signing.ensureSigned(request);
    await vi.waitFor(() => expect(dialog?.open).toBe(true));
  });
  expect(dialog.tosContent).toBe('Terms');
  expect(dialog.pending).toBe(false);
  await act(async () => {
    dialog.onConfirm?.();
    await first;
  });
  await expect(first).resolves.toBe('0x');
  expect(sign).toHaveBeenCalledTimes(1);
  await act(async () => {
    await expect(signing.ensureSigned(request)).resolves.toBe('0x');
  });
  expect(sign).toHaveBeenCalledTimes(1);
  expect(localStorage.length).toBe(1);
  const key = localStorage.key(0)!;
  expect(key).toMatch(
    /^clique:tos-signature:provider-test:eip155:1:wallet:[0-9a-f]{8}$/,
  );
  expect(localStorage.getItem(key)).toBe('0x');

  // Reads observe storage directly, including changes made by another tab.
  localStorage.setItem(key, 'external-signature');
  await act(async () => {
    await expect(signing.ensureSigned(request)).resolves.toBe(
      'external-signature',
    );
    await signing.ensureSigned({
      ...request,
      signer: { ...request.signer, account: 'another-wallet' },
      skipDialog: true,
    });
  });
  expect(localStorage.length).toBe(2);
  expect(localStorage.getItem(key)).toBe('external-signature');
  expect(sign).toHaveBeenCalledTimes(2);

  let pending!: Promise<string>;
  let rejected!: Promise<unknown>;
  await act(async () => {
    pending = signing.ensureSigned({
      ...request,
      terms: { ...request.terms, message: 'New version' },
    });
    rejected = expect(pending).rejects.toThrow('unmounted');
    await new Promise(resolve => setTimeout(resolve, 10));
  });
  await act(async () => {
    root.unmount();
  });
  roots.pop();
  await rejected;
  await expect(signing.ensureSigned(request)).rejects.toThrow('not mounted');
});
