export const INK_CHOICES = [
  { id: '#111111', name: 'Black' }, { id: '#1E3A8A', name: 'Navy' }, { id: '#14532D', name: 'Forest' },
  { id: '#4A2C17', name: 'Sepia' }, { id: '#4C1D95', name: 'Plum' },
];
export const FONT_CHOICES: { id: 'hand' | 'clean' | 'mono'; name: string; sample: string }[] = [
  { id: 'hand', name: 'Handwriting', sample: 'Patrick Hand' }, { id: 'clean', name: 'Clean', sample: 'Space Grotesk' }, { id: 'mono', name: 'Mono', sample: 'JetBrains Mono' },
];
export const CYBER_THEMES = [
  { id: 'cyan', name: 'Cyan', hex: '#00F0FF' }, { id: 'violet', name: 'Violet', hex: '#A78BFA' }, { id: 'matrix', name: 'Matrix', hex: '#4ADE80' },
  { id: 'ember', name: 'Ember', hex: '#FB923C' }, { id: 'rose', name: 'Rose', hex: '#F472B6' },
];
/** '#RRGGBB' -> 'r g b' (what the tailwind color variables expect) */
export const rgbTriple = (hex: string) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
};
export const cyberHex = (id: string) => (CYBER_THEMES.find((t) => t.id === id) ?? CYBER_THEMES[0]).hex;
