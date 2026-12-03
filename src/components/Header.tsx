import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from './primitives';
import { useApp } from '../store';
import { useTimers } from '../timers';
import { weekLabel, weekRelation, fmtClock } from '../lib/dates';
import { fmtHMS, remaining, useCooks, useNow } from '../timers';

/** Always-visible peek at running timers: tap to open the timers screen. */
function TimerChip({ cyber }: { cyber: boolean }) {
  const { list } = useCooks();
  const { setUi } = useApp();
  const running = list.filter((t) => t.endAt);
  const now = useNow(running.length > 0);
  const soonest = running.length ? Math.min(...running.map((t) => remaining(t, now))) : 0;
  return (
    <Pressable onPress={() => setUi({ timers: true })} hitSlop={6} className="flex-row items-center px-1" style={{ gap: 3 }}>
      <Text className={cyber ? 'text-xl text-cyber-dim' : 'text-base text-paper-ink'}>⏲</Text>
      {running.length > 0 && <Text className={`font-mono-b text-[10px] ${cyber ? 'text-cyber-cyan' : 'text-paper-ink'}`}>{running.length}·{fmtHMS(soonest)}</Text>}
    </Pressable>
  );
}

export function Header({ zoom, setZoom }: { zoom: 'fit' | 'pan'; setZoom: (z: 'fit' | 'pan') => void }) {
  const { data, setMode, flipWeek, weekKey, setUi } = useApp();
  const tm = useTimers();
  const cyber = data.mode === 'cyber';
  const rel = weekRelation(weekKey);
  const pill = rel === 'current' ? 'CURRENT' : rel === 'past' ? 'PAST' : 'FUTURE';

  const btn = cyber
    ? 'px-2.5 py-1 rounded-lg border border-cyber-line2 bg-cyber-card'
    : 'px-2.5 py-1 rounded border-[1.5px] border-paper-ink bg-white';
  const btnText = cyber ? 'font-mono-b text-[11px] text-slate-200' : 'font-mono-b text-[11px] text-paper-ink';

  return (
    <View className={`px-3 py-2 flex-row flex-wrap items-center justify-between ${cyber ? 'bg-cyber-nav border-b border-cyber-line' : 'bg-white border-b-[2.5px] border-paper-ink'}`} style={{ gap: 8 }}>
      <View className="flex-row items-center" style={{ gap: 8 }}>
        <Text className={cyber ? 'font-cyber-b text-lg text-white' : 'font-hand text-2xl text-paper-ink'}>otask v1</Text>
        <View className={`flex-row p-0.5 rounded-full border ${cyber ? 'border-cyber-line2 bg-cyber-bg' : 'border-[1.8px] border-paper-ink bg-white'}`}>
          <Pressable onPress={() => setMode('paper')} className={`px-2.5 py-1 rounded-full ${!cyber ? 'bg-paper-ink' : ''}`}>
            <Text className={`font-mono-b text-[11px] ${!cyber ? 'text-white' : 'text-cyber-dim'}`}>📓 Paper</Text>
          </Pressable>
          <Pressable onPress={() => setMode('cyber')} className={`px-2.5 py-1 rounded-full ${cyber ? 'bg-cyber-cyan' : ''}`}>
            <Text className={`font-mono-b text-[11px] ${cyber ? 'text-cyber-bg' : 'text-paper-ink'}`}>⚡ Cyber</Text>
          </Pressable>
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="w-full" contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'space-between', gap: 14, paddingVertical: 2 }}>
        <TimerChip cyber={cyber} />
          {(['customize', 'calendar', 'notepad', 'search', 'review', 'settings'] as const).map((k) => (
            <Pressable key={k} onPress={() => setUi(k === 'notepad' ? { notepad: 'list' } : ({ [k]: true } as any))} hitSlop={6} className="px-1"><Text className={cyber ? 'text-xl text-cyber-dim' : 'text-xl text-paper-ink'}>{k === 'customize' ? '🎛' : k === 'calendar' ? '📅' : k === 'notepad' ? '📝' : k === 'search' ? '🔍' : k === 'review' ? '📊' : '⚙'}</Text></Pressable>
          ))}
      </ScrollView>

      <View className="flex-row items-center" style={{ gap: 4 }}>
        <Pressable onPress={() => flipWeek(-1)} className={btn}><Text className={btnText}>◀ Prev</Text></Pressable>
        <View className={`flex-row items-center px-2.5 py-1 ${cyber ? 'rounded-lg border border-cyber-cyan/40 bg-cyber-card' : 'rounded border-[1.5px] border-paper-ink bg-white'}`} style={{ gap: 6 }}>
          <Text className={`font-mono-b text-[11px] ${cyber ? 'text-cyber-cyan' : 'text-paper-ink'}`}>{weekLabel(weekKey)}</Text>
          <Text className={`font-mono text-[8.5px] px-1 rounded ${cyber ? 'bg-cyber-cyan/20 text-cyber-cyan' : 'bg-paper-ink text-white'}`}>{pill}</Text>
        </View>
        <Pressable onPress={() => flipWeek(1)} className={btn}><Text className={btnText}>Next ▶</Text></Pressable>
      </View>

      {cyber ? (
        <View className="flex-row items-center" style={{ gap: 4 }}>
          <Pressable onPress={tm.toggleNsdr} className="px-2.5 py-1 rounded-lg border border-cyber-cyan/50 bg-cyber-card flex-row items-center" style={{ gap: 6 }}>
            <View className={`w-1.5 h-1.5 rounded-full bg-cyber-cyan ${tm.nsdrRunning ? '' : 'opacity-40'}`} />
            <Text className="font-mono-b text-[10.5px] text-cyber-cyan">{tm.nsdrSec === 0 ? 'NSDR DONE' : `${fmtClock(tm.nsdrSec)} NSDR`}</Text>
          </Pressable>
          <Pressable onPress={tm.resetNsdr} className="px-2 py-1 rounded-lg border border-cyber-line2 bg-cyber-card"><Text className="font-mono-b text-slate-400">↺</Text></Pressable>
        </View>
      ) : (
        <View className="flex-row p-0.5 rounded border-[1.5px] border-paper-ink">
          {(['fit', 'pan'] as const).map((z) => (
            <Pressable key={z} onPress={() => setZoom(z)} className={`px-1.5 py-0.5 rounded ${zoom === z ? 'bg-paper-ink' : ''}`}>
              <Text className={`font-mono-b text-[10px] ${zoom === z ? 'text-white' : 'text-paper-ink'}`}>{z === 'fit' ? 'Fit Spread' : 'Zoom 100%'}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
