import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/** Height of the on-screen keyboard on iOS (0 elsewhere — Android resizes the window, browsers have no on-screen keyboard). */
export function useKeyboardHeight() {
  const [h, setH] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const a = Keyboard.addListener('keyboardWillShow', (e) => setH(e.endCoordinates.height));
    const b = Keyboard.addListener('keyboardWillHide', () => setH(0));
    return () => { a.remove(); b.remove(); };
  }, []);
  return h;
}
