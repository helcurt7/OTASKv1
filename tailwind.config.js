/** Dual theme tokens: paperTheme (monochrome) vs cyberTheme (tactical HUD). */
module.exports = {
  content: ['./App.tsx', './src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        paper: { bg: '#FFFFFF', ink: 'rgb(var(--paper-ink) / <alpha-value>)', rule: '#E6E6E6', mute: '#6B7280', soft: '#F3F4F6', desk: '#E5E7EB' },
        cyber: {
          bg: '#070B14', card: '#0F172A', nav: '#0B1120',
          cyan: 'rgb(var(--cyber-accent) / <alpha-value>)', emerald: '#10B981', amber: '#F59E0B', coral: '#FB7185',
          line: '#1E293B', line2: '#334155', text: '#E2E8F0', dim: '#94A3B8', faint: '#64748B',
        },
      },
      fontFamily: {
        hand: ['PatrickHand_400Regular'],
        caveat: ['Caveat_700Bold'],
        cyber: ['SpaceGrotesk_500Medium'],
        'cyber-b': ['SpaceGrotesk_700Bold'],
        clean: ['SpaceGrotesk_500Medium'],
        'clean-b': ['SpaceGrotesk_700Bold'],
        mono: ['JetBrainsMono_400Regular'],
        'mono-b': ['JetBrainsMono_700Bold'],
      },
    },
  },
};
