import { useSyncExternalStore } from 'react';

/** A request to type something in the top-aligned "typing tab" (so the keyboard can never cover it). */
export type TypingReq = {
  title: string;
  placeholder?: string;
  initial?: string;
  multiline?: boolean;
  hint?: string;
  submitLabel?: string;
  /** second optional line, e.g. an event date */
  extra?: { placeholder: string; initial?: string };
  /** live = every keystroke is saved immediately (permanent notes) */
  live?: boolean;
  onLive?: (text: string) => void;
  onSubmit?: (text: string, extra?: string) => void;
};

let cur: TypingReq | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export const openTyping = (r: TypingReq) => { cur = r; emit(); };
export const closeTyping = () => { cur = null; emit(); };
export const useTyping = () => useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, () => cur);
