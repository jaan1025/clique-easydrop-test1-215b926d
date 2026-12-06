import { useMemo, useState } from 'react';

import { usePersistFn } from './use-persist-fn';

export interface DisclosureState {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  onToggle: () => void;
}

// Template-local open/close state for dialogs and drawers (carried over from
// the old `@airdrop/shared`). Callbacks are persisted, the state object is
// memoized — safe to spread into props or use as an effect dep.
export const useDisclosure = (initialState = false): DisclosureState => {
  const [isOpen, setIsOpen] = useState(initialState);

  const onClose = usePersistFn(() => {
    setIsOpen(false);
  });

  const onOpen = usePersistFn(() => {
    setIsOpen(true);
  });

  const onToggle = usePersistFn(() => {
    setIsOpen(prev => !prev);
  });

  return useMemo(
    () => ({ isOpen, onClose, onOpen, onToggle }),
    [isOpen, onClose, onOpen, onToggle],
  );
};
