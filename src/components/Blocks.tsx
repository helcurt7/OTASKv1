import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from './primitives';
import { useApp } from '../store';
import { BlockCfg, Column } from '../types';
import { BLOCK_LABEL_KEY, BLOCK_NAME, isCustom } from '../lib/layout';
import { dayDates, iso, parseIso, visibleDays } from '../lib/dates';
import { openTyping } from '../lib/typing';
import { Dot, INK, PaperInput, handBox } from './ui';
import { InkCanvas } from './InkCanvas';
import { uid } from '../lib/seed';

export const KS = { S: 0.85, M: 1, L: 1.2 } as const; // text/thumb scale by block size

const T = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <Text className={`font-hand text-paper-ink ${className}`}>{children}</Text>
);

/** Optional title line for a built-in block (empty until you give it a name). */
export function SectionTitle({ k, className = 'text-[16px] mb-1' }: { k: string; className?: string }) {
  const { label } = useApp();
  const t = label(k);
  return t ? <T className={className}>{t}</T> : null;
}

const Mini = ({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) => (
  <Pressable onPress={onPress} hitSlop={4} style={{ borderWidth: 1, borderColor: '#6B7280', backgroundColor: on ? '#111827' : '#fff', minWidth: 22, alignItems: 'center' }} className="px-1 py-0.5 rounded">
    <Text className="font-mono-b text-[10px]" style={{ color: on ? '#fff' : '#111827' }}>{label}</Text>
  </Pressable>
);

/** In normal mode: just the block (nothing at all if hidden). In "edit layout" mode: a frame with ▲ ▼ S M L hide rename delete. */
export function BlockFrame({ col, cfg, children }: { col: Column; cfg: BlockCfg; children: React.ReactNode }) {
  const { editLayout, layoutMove, layoutSize, layoutHide, layoutRemove, label, setLabel, setBlockTitle } = useApp();
  if (!editLayout) return cfg.hidden ? null : <>{children}</>;
  const custom = isCustom(cfg.type);
  const labelKey = BLOCK_LABEL_KEY[cfg.type];
  const rename = () => openTyping({
    title: `Rename “${BLOCK_NAME[cfg.type]}”`, initial: custom ? cfg.title ?? '' : label(labelKey ?? ''), placeholder: 'New name',
    onSubmit: (t) => (custom ? setBlockTitle(cfg.id, t) : labelKey && setLabel(labelKey, t)),
  });
  return (
    <View style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#6366F1', borderRadius: 6, padding: 3, opacity: cfg.hidden ? 0.55 : 1 }}>
      <View style={{ backgroundColor: '#EEF2FF', borderRadius: 4, padding: 3, marginBottom: 4 }}>
        <Text className="font-mono-b text-[9.5px]" style={{ color: '#4338CA' }}>{BLOCK_NAME[cfg.type].toUpperCase()}{cfg.hidden ? ' · HIDDEN' : ''}</Text>
        <View className="flex-row flex-wrap items-center mt-0.5" style={{ gap: 4 }}>
          <Mini label="▲" onPress={() => layoutMove(col, cfg.id, -1)} /><Mini label="▼" onPress={() => layoutMove(col, cfg.id, 1)} />
          {(['S', 'M', 'L'] as const).map((s) => <Mini key={s} label={s} on={cfg.size === s} onPress={() => layoutSize(col, cfg.id, s)} />)}
          <Mini label={cfg.hidden ? '👁 show' : '🚫 hide'} onPress={() => layoutHide(col, cfg.id)} />
          {(labelKey || custom) && <Mini label="✎ name" onPress={rename} />}
          {custom && <Mini label="🗑" onPress={() => layoutRemove(col, cfg.id)} />}
        </View>
      </View>
      {cfg.hidden ? null : children}
    </View>
  );
}

/* ------------------------------ your own blocks ------------------------------ */
const boxStyle = [handBox, { backgroundColor: 'rgba(255,255,255,0.9)', padding: 8 }] as const;

function Title({ cfg }: { cfg: BlockCfg }) {
  return cfg.title ? <T className="text-[16px] underline mb-1">{cfg.title}</T> : null;
}

function HabitBlock({ cfg }: { cfg: BlockCfg }) {
  const { week, setBlockData } = useApp();
  const d = cfg.data ?? { habits: [] };
  const vis = visibleDays(week.key), dates = dayDates(week.key);
  const set = (habits: any[]) => setBlockData(cfg.id, { ...d, habits });
  const toggle = (hid: number, key: string) => set(d.habits.map((h: any) => (h.id === hid ? { ...h, done: { ...h.done, [key]: !h.done[key] } } : h)));
  return (
    <View style={boxStyle as any}>
      <Title cfg={cfg} />
      <View className="flex-row items-center mb-0.5" style={{ gap: 3 }}>
        <View style={{ flex: 1 }} />
        {vis.map((i) => <Text key={i} className="font-mono text-[8.5px] text-paper-mute" style={{ width: 17, textAlign: 'center' }}>{dates[i].getDate()}</Text>)}
        <View style={{ width: 12 }} />
      </View>
      {d.habits.map((h: any) => (
        <View key={h.id} className="flex-row items-center py-0.5" style={{ gap: 3 }}>
          <Pressable style={{ flex: 1 }} onPress={() => openTyping({ title: 'Habit name', initial: h.name, onSubmit: (t) => set(d.habits.map((x: any) => (x.id === h.id ? { ...x, name: t } : x))) })}>
            <T className="text-[13px]">{h.name}</T>
          </Pressable>
          {vis.map((i) => { const key = iso(dates[i]); return <View key={i} style={{ width: 17, alignItems: 'center' }}><Dot on={!!h.done[key]} size={13} onPress={() => toggle(h.id, key)} /></View>; })}
          <Pressable onPress={() => set(d.habits.filter((x: any) => x.id !== h.id))} hitSlop={6} style={{ width: 12 }}><Text className="font-mono-b text-[9px] text-paper-mute">✕</Text></Pressable>
        </View>
      ))}
      <Pressable className="mt-1 self-start" onPress={() => openTyping({ title: 'New habit', placeholder: 'e.g. read 10 pages', submitLabel: 'Add', onSubmit: (t) => set([...d.habits, { id: uid(), name: t, done: {} }]) })}
        style={{ borderBottomWidth: 1, borderStyle: 'dashed', borderColor: INK }}><T className="text-[12px]">+ add habit</T></Pressable>
    </View>
  );
}

function CounterBlock({ cfg }: { cfg: BlockCfg }) {
  const { setBlockData } = useApp();
  const v: number = cfg.data?.value ?? 0;
  const set = (n: number) => setBlockData(cfg.id, { ...cfg.data, value: n });
  const btn = (label: string, n: number) => (
    <Pressable onPress={() => set(v + n)} style={{ borderWidth: 1.8, borderColor: INK, width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }}>
      <Text className="font-mono-b text-[16px] text-paper-ink">{label}</Text></Pressable>
  );
  return (
    <View style={boxStyle as any}>
      <Title cfg={cfg} />
      <View className="flex-row items-center justify-between">
        {btn('−', -1)}
        <Pressable onPress={() => openTyping({ title: 'Set value', initial: String(v), placeholder: 'number', submitLabel: 'Set', onSubmit: (t) => { const n = parseFloat(t); if (!isNaN(n)) set(n); } })}>
          <Text className="font-mono-b text-[30px] text-paper-ink">{v}</Text></Pressable>
        {btn('+', 1)}
      </View>
      <View className="flex-row justify-center mt-1" style={{ gap: 14 }}>
        {[5, 10].map((n) => <Pressable key={n} onPress={() => set(v + n)}><Text className="font-mono-b text-[11px] text-paper-mute">+{n}</Text></Pressable>)}
        <Pressable onPress={() => set(0)}><Text className="font-mono-b text-[11px] text-paper-mute">reset</Text></Pressable>
      </View>
    </View>
  );
}

function ChecklistBlock({ cfg }: { cfg: BlockCfg }) {
  const { setBlockData } = useApp();
  const items: { id: number; text: string; done: boolean }[] = cfg.data?.items ?? [];
  const set = (n: typeof items) => setBlockData(cfg.id, { ...cfg.data, items: n });
  return (
    <View style={boxStyle as any}>
      <Title cfg={cfg} />
      {items.map((it) => (
        <View key={it.id} className="flex-row items-center py-0.5" style={{ gap: 6 }}>
          <Pressable style={{ flex: 1 }} onPress={() => set(items.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x)))}>
            <T className={`text-[13.5px] ${it.done ? 'line-through text-paper-mute' : ''}`}>{it.text}</T></Pressable>
          <Dot on={it.done} size={13} onPress={() => set(items.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x)))} />
          <Pressable onPress={() => set(items.filter((x) => x.id !== it.id))} hitSlop={6}><Text className="font-mono-b text-[9px] text-paper-mute">✕</Text></Pressable>
        </View>
      ))}
      <View className="mt-1"><PaperInput placeholder="+ add item" onAdd={(t) => set([...items, { id: uid(), text: t, done: false }])} /></View>
    </View>
  );
}

function QuoteBlock({ cfg }: { cfg: BlockCfg }) {
  const { setBlockData } = useApp();
  const text: string = cfg.data?.text ?? '';
  return (
    <Pressable style={boxStyle as any} onPress={() => openTyping({ title: cfg.title || 'Quote', multiline: true, initial: text, live: true, submitLabel: 'Done', onLive: (v) => setBlockData(cfg.id, { ...cfg.data, text: v }) })}>
      <Title cfg={cfg} />
      <Text className="font-caveat text-[20px] text-paper-ink" style={{ lineHeight: 26 }}>{text || 'tap to write something that keeps you going'}</Text>
    </Pressable>
  );
}

function CountdownBlock({ cfg }: { cfg: BlockCfg }) {
  const { setBlockData } = useApp();
  const { label: name = 'countdown', date = '' } = cfg.data ?? {};
  const n = date ? Math.round((parseIso(date).getTime() - new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime()) / 86400000) : null;
  const edit = () => openTyping({
    title: 'Countdown', initial: name, placeholder: 'What are you counting to?', extra: { placeholder: 'Date (12-25 or 2027-03-08)', initial: date }, submitLabel: 'Save',
    onSubmit: (t, d) => {
      let iso2 = date;
      if (d) { const m = d.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/) ?? null, md = d.match(/^(\d{1,2})[-/](\d{1,2})$/);
        const y = new Date().getFullYear(), p = (x: number) => String(x).padStart(2, '0');
        if (m) iso2 = `${m[1]}-${p(+m[2])}-${p(+m[3])}`; else if (md) { iso2 = `${y}-${p(+md[1])}-${p(+md[2])}`; if (iso2 < iso(new Date())) iso2 = `${y + 1}-${p(+md[1])}-${p(+md[2])}`; } }
      setBlockData(cfg.id, { label: t, date: iso2 });
    },
  });
  return (
    <Pressable style={boxStyle as any} onPress={edit}>
      <Title cfg={cfg} />
      <T className="text-[15px]">{name}</T>
      <Text className="font-mono-b text-[32px] text-paper-ink">{n === null ? '—' : n > 0 ? n : n === 0 ? 'today' : '✓'}</Text>
      <Text className="font-mono text-[10px] text-paper-mute">{n === null ? 'tap to set a date' : n > 0 ? `day${n === 1 ? '' : 's'} to go · ${date}` : n === 0 ? date : `${date} · passed`}</Text>
    </Pressable>
  );
}

function SketchBlock({ cfg }: { cfg: BlockCfg }) {
  const { setBlockData, pen } = useApp();
  const [mode, setMode] = useState<'off' | 'draw' | 'eraser'>('off');
  const h = { S: 110, M: 190, L: 320 }[cfg.size];
  return (
    <View style={boxStyle as any}>
      <View className="flex-row items-center justify-between mb-1">
        <T className="text-[16px] underline">{cfg.title}</T>
        <View className="flex-row" style={{ gap: 4 }}>
          {([['draw', '✎'], ['eraser', '⌫']] as const).map(([m, l]) => (
            <Pressable key={m} onPress={() => setMode(mode === m ? 'off' : m)} style={{ borderWidth: 1.2, borderColor: INK, backgroundColor: mode === m ? INK : '#fff' }} className="px-1.5 rounded">
              <Text className="font-mono-b text-[11px]" style={{ color: mode === m ? '#fff' : INK }}>{l}</Text></Pressable>))}
          <Pressable onPress={() => setBlockData(cfg.id, { ink: [] })} style={{ borderWidth: 1.2, borderColor: INK }} className="px-1.5 rounded"><Text className="font-mono-b text-[11px] text-paper-ink">clear</Text></Pressable>
        </View>
      </View>
      <View style={{ height: h, borderWidth: 1, borderColor: '#D1D5DB', backgroundColor: '#fff' }}>
        <InkCanvas strokes={cfg.data?.ink ?? []} onChange={(s) => setBlockData(cfg.id, { ink: s })} tool={mode === 'off' ? 'type' : mode} color={pen.color} hl={pen.hl} />
      </View>
    </View>
  );
}

export function CustomBlock({ cfg }: { cfg: BlockCfg }) {
  switch (cfg.type) {
    case 'habit': return <HabitBlock cfg={cfg} />;
    case 'counter': return <CounterBlock cfg={cfg} />;
    case 'checklist': return <ChecklistBlock cfg={cfg} />;
    case 'quote': return <QuoteBlock cfg={cfg} />;
    case 'countdown': return <CountdownBlock cfg={cfg} />;
    case 'sketch': return <SketchBlock cfg={cfg} />;
    default: return null;
  }
}
