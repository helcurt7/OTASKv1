import '../global.css';
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Text } from './components/primitives';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
// Deep imports: bundle only the font files we use (the package barrel pulls in every weight).
import { PatrickHand_400Regular } from '@expo-google-fonts/patrick-hand/400Regular';
import { Caveat_700Bold } from '@expo-google-fonts/caveat/700Bold';
import { SpaceGrotesk_500Medium } from '@expo-google-fonts/space-grotesk/500Medium';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import { JetBrainsMono_400Regular } from '@expo-google-fonts/jetbrains-mono/400Regular';
import { JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono/700Bold';
import { vars } from 'nativewind';
import { AppProvider, useApp } from './store';
import { FontCtx } from './components/primitives';
import { CYAN, INK, setCyberAccent, setInkColor, setSurface } from './components/ui';
import { cyberHex, rgbTriple } from './lib/look';
import { TimerProvider, CooksProvider } from './timers';
import { Header } from './components/Header';
import { PaperScreen } from './components/PaperSpread';
import { CyberHud } from './components/CyberHud';
import { Modals } from './components/Modals';
import { initNotifications } from './lib/remind';
import { shareBackup } from './lib/exporter';
import { useKeyboardHeight } from './lib/keyboard';

initNotifications();

function Notice() {
  const { notice, dismissNotice, setSetting, data } = useApp();
  const cyber = data.mode === 'cyber';
  if (!notice) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 12, right: 12, bottom: 18, zIndex: 1000, elevation: 30, alignItems: 'center' }}>
      <View className="rounded-xl px-3 py-2 flex-row items-center" style={{ backgroundColor: cyber ? '#16213A' : INK, borderWidth: cyber ? 1 : 0, borderColor: CYAN, gap: 10, width: '100%', maxWidth: 560 }}>
        <Text className="flex-1 font-hand text-[14px] text-white">{notice.text}</Text>
        {notice.action && (
          <Pressable onPress={() => { notice.action!.run(); dismissNotice(); }} className="px-2 py-0.5 rounded" style={{ backgroundColor: cyber ? CYAN : '#fff' }}>
            <Text className="font-mono-b text-[11px]" style={{ color: '#070B14' }}>{notice.action.label}</Text></Pressable>)}
        {notice.offKey && <Pressable onPress={() => setSetting(notice.offKey!, false)}><Text className="font-mono-b text-[10px] text-white underline">turn off</Text></Pressable>}
        <Pressable onPress={dismissNotice}><Text className="font-mono-b text-white">✕</Text></Pressable>
      </View>
    </View>
  );
}

function Shell() {
  const { data, settings, setSetting, flash, getBackup, startFresh } = useApp();

  // First run only: the page starts with sample data so you can look around.
  useEffect(() => {
    if (settings.welcomed) return;
    setSetting('welcomed', true);
    flash({ text: 'This page has sample data so you can look around. Ready to start your own?', ms: 25000, action: { label: 'Start fresh', run: startFresh } });
  }, []);

  // Weekly backup nudge: once a week, offer to save a copy (share sheet -> Files / Drive / iCloud).
  useEffect(() => {
    if (!settings.weeklyBackup) return;
    if (!settings.lastBackup) { setSetting('lastBackup', Date.now()); return; }
    if (Date.now() - settings.lastBackup > 7 * 86400000) {
      flash({
        text: 'Weekly backup is due — save a copy of your data.', offKey: 'weeklyBackup', ms: 15000,
        action: { label: 'Save', run: async () => { if (await shareBackup(getBackup())) setSetting('lastBackup', Date.now()); } },
      });
    }
  }, []);

  const [zoom, setZoom] = useState<'fit' | 'pan'>('fit');
  const kb = useKeyboardHeight();
  const cyber = data.mode === 'cyber';
  return (
    <SafeAreaView className={`flex-1 ${cyber ? 'bg-cyber-nav' : 'bg-white'}`} style={{ paddingBottom: kb }}>
      <StatusBar style={cyber ? 'light' : 'dark'} />
      <Header zoom={zoom} setZoom={setZoom} />
      <Modals />
      <View className="flex-1" style={cyber ? { width: '100%', maxWidth: 560, alignSelf: 'center' } : undefined}>{cyber ? <CyberHud /> : <PaperScreen zoom={zoom} />}</View>
      <Notice />
    </SafeAreaView>
  );
}

/** Applies the user's look: ink colour, font style, Cyber accent. Re-mounts the page when a colour changes so every style re-reads it. */
function LookRoot({ children }: { children: React.ReactNode }) {
  const { settings, data } = useApp();
  const cyberMode = data.mode === 'cyber';
  const accent = cyberHex(settings.cyberTheme);
  const inkNow = cyberMode ? '#E2E8F0' : settings.ink;
  setSurface(cyberMode); setInkColor(inkNow); setCyberAccent(accent); // live values read during render
  const triple = { '--paper-ink': rgbTriple(inkNow), '--cyber-accent': rgbTriple(accent) };
  useEffect(() => { // browser: popups render outside the root element, so set the variables on <html> too
    if (Platform.OS !== 'web') return;
    Object.entries(triple).forEach(([k, v]) => document.documentElement.style.setProperty(k, v));
  }, [triple['--paper-ink'], triple['--cyber-accent']]);
  return (
    <FontCtx.Provider value={cyberMode && settings.font === 'hand' ? 'clean' : settings.font}>
      <View key={inkNow + settings.cyberTheme + (cyberMode ? 'c' : 'p')} style={[{ flex: 1 }, vars(triple)]}>{children}</View>
    </FontCtx.Provider>
  );
}

export default function App() {
  const [loaded] = useFonts({
    PatrickHand_400Regular, Caveat_700Bold, SpaceGrotesk_500Medium, SpaceGrotesk_700Bold,
    JetBrainsMono_400Regular, JetBrainsMono_700Bold,
  });
  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <AppProvider>
        <TimerProvider>
          <CooksProvider>
            <LookRoot><Shell /></LookRoot>
          </CooksProvider>
        </TimerProvider>
      </AppProvider>
    </SafeAreaProvider>
  );
}
