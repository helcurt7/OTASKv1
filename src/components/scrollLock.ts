import { createContext } from 'react';
/** A scrollable parent provides this; drawing / dragging inside it calls lock(true) so the parent doesn't scroll away. */
export const ScrollLock = createContext<(locked: boolean) => void>(() => {});
