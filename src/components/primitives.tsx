import React, { createContext, useContext } from 'react';
import { Text as RNText, TextInput as RNTextInput } from 'react-native';

export type FontStyleId = 'hand' | 'clean' | 'mono';
export const FontCtx = createContext<FontStyleId>('hand');

/** Swap the handwriting classes for the user's font choice (everything else is unchanged). */
const remap = (cn: string | undefined, f: FontStyleId) => {
  if (!cn || f === 'hand') return cn;
  return cn.replace(/\bfont-hand\b/g, f === 'clean' ? 'font-clean' : 'font-mono').replace(/\bfont-caveat\b/g, f === 'clean' ? 'font-clean-b' : 'font-mono-b');
};

type TP = React.ComponentProps<typeof RNText> & { className?: string };
type IP = React.ComponentProps<typeof RNTextInput> & { className?: string };

export const Text = React.forwardRef<any, TP>((props, ref) => {
  const f = useContext(FontCtx);
  return <RNText ref={ref} {...props} className={remap(props.className, f)} />;
});
Text.displayName = 'Text';

export const TextInput = React.forwardRef<any, IP>((props, ref) => {
  const f = useContext(FontCtx);
  return <RNTextInput ref={ref} {...props} className={remap(props.className, f)} />;
});
TextInput.displayName = 'TextInput';
