import React, { useEffect, useState } from 'react';
import { BackHandler, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Text, TextInput } from './primitives';
import Svg, { Polyline } from 'react-native-svg';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useApp } from '../store';
import { useTimers } from '../timers';
import { CN, dayDates, dayStatus } from '../lib/dates';
import { isDone } from '../lib/parse';
import { InkCanvas } from './InkCanvas';
import { Dot, Hatch, INK, PaperInput, handBox, handOval } from './ui';
import { InkPad } from './Modals';
import { ScrollLock } from './scrollLock';
import { BlockFrame, CustomBlock, SectionTitle } from './Blocks';
import { useKeyboardHeight } from '../lib/keyboard';

/** The old right-most page, as a native-size slide-in drawer (H task / 当天 / done log). */
export function PaperDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { week, day, dayIdx, act, inkTool, setUi, pen, label, data, editLayout } = useApp();
  const tm = useTimers();
  const { width } = useWindowDimensions();
  const pw = Math.min(width * 0.9, 380);
  const [locked, setLocked] = useState(false);
  const kb = useKeyboardHeight(); // iOS: lift the drawer above the keyboard
  const x = useSharedValue(-pw);
  useEffect(() => { x.value = withTiming(open ? 0 : -pw - 20, { duration: 220 }); }, [open, pw]);
  useEffect(() => { // Android back button closes the drawer instead of leaving the app
    if (!open) return;
    const h = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => h.remove();
  }, [open]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const status = dayStatus(week.key, dayIdx);
  const date = dayDates(week.key)[dayIdx];
  const tag = `${date.getDate()} ${CN[dayIdx]}`;
  const mm = String(Math.floor(tm.heavySec / 60)).padStart(2, '0'), ss = String(tm.heavySec % 60).padStart(2, '0');
  const seg = (on: boolean) => ({ backgroundColor: on ? INK : '#fff', borderWidth: 1, borderColor: INK });
  const hDone = !!day.h && isDone(day.h);

  const sections: Record<string, React.ReactNode> = {
    hmain: (
            <View style={{ borderBottomWidth: 2.5, borderColor: INK }} className="px-3 py-3">
              <SectionTitle k="hmain" />
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center" style={{ gap: 8 }}>
                  <View style={[handOval, { width: 38, height: 38, borderWidth: 2.5 }]} className="items-center justify-center"><Text className="font-caveat text-[24px] text-paper-ink">H</Text></View>
                  <Text className="font-mono-b text-[16px] text-paper-ink underline">{mm}:{ss}</Text>
                  <Svg width={16} height={16} viewBox="0 0 24 24"><Polyline points="13 2 4 14 12 14 11 22 20 10 12 10 13 2" stroke={INK} strokeWidth={2} fill="none" strokeLinejoin="round" /></Svg>
                </View>
                <Pressable onPress={onClose} hitSlop={10}><Text className="font-mono-b text-lg text-paper-ink">✕</Text></Pressable>
              </View>
              <View className="flex-row mt-2" style={{ gap: 4 }}>
                {[45, 60].map((m) => (
                  <Pressable key={m} onPress={() => tm.setHeavyMin(m as 45 | 60)} style={seg(tm.heavyMin === m)} className="px-2.5 py-1 rounded">
                    <Text className="font-mono-b text-[11px]" style={{ color: tm.heavyMin === m ? '#fff' : INK }}>{m}m</Text></Pressable>
                ))}
                <Pressable onPress={tm.toggleHeavy} style={seg(true)} className="px-3 py-1 rounded"><Text className="font-mono-b text-[11px] text-white">{tm.heavyRunning ? 'Pause' : 'Start'}</Text></Pressable>
              </View>
  
              <View className="flex-row items-center mt-2 pb-1" style={{ borderBottomWidth: 1.5, borderColor: INK, gap: 6 }}>
                <TextInput value={day.h?.text ?? ''} onChangeText={act.setHText} placeholder="Set 1/1 [H] Main Task..." placeholderTextColor="#6B7280"
                  className={`flex-1 font-hand text-[16px] ${hDone ? 'line-through text-paper-mute' : 'text-paper-ink'}`} style={{ padding: 0 }} />
                <View style={{ borderWidth: 1, borderColor: INK }} className="px-1.5 rounded"><Text className="font-mono-b text-[10px] text-paper-ink">{tag}</Text></View>
              </View>
              {day.h && (
                <View className="flex-row items-center mt-1.5 flex-wrap" style={{ gap: 5 }}>
                  {day.h.rings.map((r, i) => <Dot key={i} on={r} size={16} onPress={() => act.toggleRing({ k: 'h', i: dayIdx }, day.h!.id, i)} />)}
                  <Pressable onPress={() => setUi({ sheet: { loc: { k: 'h', i: dayIdx }, id: day.h!.id } })}><Text className="font-mono text-[10px] text-paper-mute ml-1">edit ›</Text></Pressable>
                </View>
              )}
  
              <View style={{ height: 200 }} className="my-2">
                <TextInput multiline value={day.hNotes} onChangeText={act.setHNotes} placeholder="Closed-book recall (reconstruct from zero notes)..." placeholderTextColor="#6B7280"
                  className="font-hand text-[15px] text-paper-ink flex-1" style={{ lineHeight: 24, padding: 0, textAlignVertical: 'top' }} />
                <InkCanvas strokes={day.hInk} onChange={act.setDayInk} tool={inkTool} color={pen.color} hl={pen.hl} />
              </View>
              <Pressable onPress={act.toggleHDone} style={{ backgroundColor: hDone ? '#fff' : INK, borderWidth: 1.8, borderColor: INK }} className="py-2 rounded items-center">
                <Text className="font-mono-b text-[12px]" style={{ color: hDone ? INK : '#fff' }}>{hDone ? '[H] Completed ●' : 'Complete [H] ●'}</Text>
              </Pressable>
            </View>
    ),
    spot: (
            <View style={{ borderBottomWidth: 2.5, borderColor: INK, minHeight: 170 }} className="px-3 py-3">
              {status === 'future' && <Hatch />}
              <View className="flex-row items-center justify-between mb-1.5">
                <View className="flex-row items-center" style={{ gap: 6 }}><Text className="font-hand text-[22px] text-paper-ink">{label('spot')}</Text><Text className="font-mono text-[10px] text-paper-mute">({tag})</Text></View>
                <Text className="font-mono-b text-[10px] text-paper-ink">{status === 'future' ? '🔒 LOCKED' : status === 'today' ? 'TODAY' : 'PAST'}</Text>
              </View>
              {status === 'future' ? (
                <View className="items-center pt-2"><View style={handBox} className="bg-white px-3 py-2 items-center">
                  <Text className="font-mono-b text-[11px] text-paper-ink">🔒 Locked until day arrives</Text>
                  <Text className="font-hand text-[13px] text-paper-mute">Zero pre-planning future 当天 rows.</Text></View></View>
              ) : (<>
                {day.onTheSpot.length ? day.onTheSpot.map((s) => (
                  <Pressable key={s.id} onPress={() => act.toggleSpot(s.id)} className="flex-row items-center justify-between py-1">
                    <Text className={`font-hand text-[15px] flex-1 ${s.done ? 'line-through text-paper-mute' : 'text-paper-ink'}`}>• {s.text}</Text><Dot on={s.done} size={15} />
                  </Pressable>)) : <Text className="font-hand text-[14px] text-paper-mute">Empty spot slot — add below...</Text>}
                <View className="mt-2"><PaperInput placeholder="+ on-the-spot task" onAdd={act.addSpot} /></View>
              </>)}
            </View>
    ),
    log: (
            <View className="px-3 py-3" style={{ minHeight: 170 }}>
              <View className="flex-row items-center justify-between mb-1.5">
                <Text className="font-hand text-[22px] text-paper-ink">{label('log')}</Text><Text className="font-mono-b text-[11px] text-paper-ink">{day.doneLog.length} kills</Text>
              </View>
              {day.doneLog.map((k) => (
                <View key={k.id} className="flex-row items-center justify-between py-0.5">
                  <Text className="font-hand text-[14px] text-paper-ink flex-1" numberOfLines={1}><Text className="font-mono text-[10px] text-paper-mute">{k.time} </Text>{k.text}</Text><Dot on size={11} />
                </View>))}
              <View className="mt-2"><PaperInput placeholder="+ log kill" onAdd={act.addKill} /></View>
            </View>
    ),
    evening: (
            <View style={{ borderTopWidth: 2.5, borderColor: INK }} className="px-3 py-3">
              <Text className="font-hand text-[22px] text-paper-ink mb-1">{label('evening')}</Text>
              <TextInput value={day.reflect} onChangeText={act.setReflect} placeholder="what went well today…" placeholderTextColor="#6B7280"
                className="font-hand text-[16px] text-paper-ink border-b border-dashed border-paper-ink py-1" />
              <Text className="font-mono text-[10px] text-paper-mute mt-3 mb-1">how did the day feel? (tap, then doodle your energy)</Text>
              <View className="flex-row mb-2" style={{ gap: 8 }}>
                {['😀', '🙂', '😐', '😕', '😴'].map((m) => (
                  <Pressable key={m} onPress={() => act.setMood(m)} className={`px-1 rounded ${day.mood === m ? 'bg-paper-desk border border-paper-ink' : ''}`}><Text style={{ fontSize: 26 }}>{m}</Text></Pressable>))}
              </View>
              <InkPad strokes={day.energyInk} onChange={act.setEnergyInk} w={Math.min(pw - 30, 320)} h={110} />
            </View>
    ),
  };

  return (
    <>
      {open && <Pressable onPress={onClose} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.35)' }} />}
      <Animated.View pointerEvents={open ? 'auto' : 'none'} style={[{ position: 'absolute', left: 0, top: 0, bottom: kb, width: pw, backgroundColor: '#fff', borderRightWidth: 2.5, borderColor: INK }, st]}>
        <ScrollLock.Provider value={setLocked}>
        <ScrollView keyboardShouldPersistTaps="handled" scrollEnabled={!locked} contentContainerStyle={{ paddingBottom: 30 }}>
          {data.layout.drawer.map((cfg) => (
            <BlockFrame key={cfg.id} col="drawer" cfg={cfg}>{sections[cfg.type] ?? <CustomBlock cfg={cfg} />}</BlockFrame>
          ))}
          {editLayout && (
            <Pressable onPress={() => setUi({ addBlock: 'drawer' })} style={{ margin: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#6366F1', borderRadius: 6, padding: 8, alignItems: 'center' }}>
              <Text className="font-mono-b text-[11px]" style={{ color: '#4338CA' }}>＋ add a block here</Text></Pressable>
          )}
        </ScrollView>
        </ScrollLock.Provider>
      </Animated.View>
    </>
  );
}
