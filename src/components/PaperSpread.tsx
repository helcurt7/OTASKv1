import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { Text, TextInput } from './primitives';
import { openTyping } from '../lib/typing';
import { ask } from '../lib/dialog';
import Svg, { Circle, Polygon, Line as SvgLine } from 'react-native-svg';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming, Easing } from 'react-native-reanimated';
import { useApp, MAX_GYM, MAX_ROUTINES } from '../store';
import { ScrollLock } from './scrollLock';
import { useTimers } from '../timers';
import { CN, dayDates, dayStatus, eventWhen, visibleDays } from '../lib/dates';
import { BlockFrame, CustomBlock, KS, SectionTitle } from './Blocks';
import { fmtMinutes, isDone } from '../lib/parse';
import { BlockCfg, Loc, Sticky, Task } from '../types';
import { InkCanvas } from './InkCanvas';
import { PanZoom, useZoom, ZoomControl } from './PanZoom';
import { DragProvider, Draggable, useDropTarget } from './Drag';
import { PaperDrawer } from './PaperDrawer';
import { Dot, INK, InkThumb, PaperInput, RuledBg, StickFigure, handBox, handOval, openBottom, openRight } from './ui';
import { PenColors } from './Modals';

export const SPREAD_W = 720;
export const SPREAD_H = 800;

const T = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <Text className={`font-hand text-paper-ink ${className}`}>{children}</Text>
);

/** A task = tap text for the sheet ([H], rings, handwriting…), drag to move, tap a ring to fill it,
 *  drop the ring token on it for +1 ring. */
function TaskRow({ loc, task, size = 12, rule }: { loc: Loc; task: Task; size?: number; rule?: boolean }) {
  const { act, openSheet } = useTaskUi();
  const ref = useDropTarget(`t${task.id}`, 'ring', () => act.addRing(loc, task.id));
  const done = isDone(task);
  return (
    <View ref={ref} collapsable={false} style={rule ? { borderBottomWidth: 1, borderColor: '#E6E6E6', paddingBottom: 5 } : undefined}>
      <Draggable payload={{ type: 'task', loc, id: task.id, label: task.text }} onTap={() => openSheet(loc, task.id)}>
        {task.ink?.length ? <InkThumb strokes={task.ink} srcW={280} srcH={84} w={size * 9} h={size * 2.7} />
          : (
            <View>
              <T className={`leading-[13px] ${done ? 'text-paper-mute' : ''}`}><Text style={{ fontSize: size }}>{task.text}</Text></T>
              {done && <View pointerEvents="none" style={{ position: 'absolute', left: -2, right: -2, top: '48%', height: 2, backgroundColor: INK, transform: [{ rotate: '-3deg' }], borderRadius: 2 }} />}
            </View>
          )}
        {!!task.minutes && <Text className="font-mono text-[8.5px] text-paper-mute">⏱ {fmtMinutes(task.minutes)}</Text>}
      </Draggable>
      <View className="flex-row flex-wrap mt-0.5" style={{ gap: 3 }}>
        {task.rings.map((r, i) => <Dot key={i} on={r} size={size >= 12 ? 13 : 10} onPress={() => act.toggleRing(loc, task.id, i)} />)}
      </View>
    </View>
  );
}
function useTaskUi() {
  const { act, setUi } = useApp();
  return { act, openSheet: (loc: Loc, id: number) => setUi({ sheet: { loc, id } }) };
}

/* ------------------------------ BLOCKS ------------------------------ */
function BoardBlock({ cfg }: { cfg: BlockCfg }) {
  const { week, act, setUi, label } = useApp();
  const k = KS[cfg.size];
  const boardRef = useDropTarget('board', 'task', (p) => { if (p.type === 'task') act.moveTask(p.loc, p.id, { k: 'board' }); });
  return (
    <View>
      <View className="items-center mb-1.5">
        <View style={openBottom} className="px-3 pt-0.5"><Text className="font-caveat text-xl text-paper-ink">{label('p1p2')}</Text></View>
      </View>
      <View style={handOval} className="px-2 py-1 items-center"><T className="text-[14px]">{label('board')}</T></View>

      <View ref={boardRef} collapsable={false} className="mt-2" style={{ gap: 7, minHeight: { S: 36, M: 70, L: 150 }[cfg.size] }}>
        {week.bounties.map((b) => <TaskRow key={b.id} loc={{ k: 'board' }} task={b} size={13 * k} rule />)}
        {!week.bounties.length && <T className="text-[12px] text-paper-mute">empty — tap "notes" to add tasks</T>}
      </View>
      <View className="flex-row items-center mt-2" style={{ gap: 8 }}>
        <View className="flex-1"><PaperInput placeholder="+ add (homework 2 45)" onAdd={(t) => act.addTasks('board', t)} /></View>
        <Pressable onPress={() => setUi({ notes: 'board' })} style={handBox} className="px-2 py-0.5 bg-white"><T className="text-[12px]">📝 notes</T></Pressable>
      </View>
      {!!label('boardHint') && <T className="text-[10px] text-paper-mute mt-1">{label('boardHint')}</T>}
    </View>
  );
}

/** Up to 2 rows of weekly routines. Each row has a name you choose and up to 3 activities. */
function RoutinesBlock({ cfg }: { cfg: BlockCfg }) {
  const { week, act, setUi } = useApp();
  const k = KS[cfg.size];
  const removeRow = (b: number) => {
    const go = () => act.removeRoutine(b);
    if (!week.routines[b].exercises.length) return go();
    ask('Remove this row?', `"${week.routines[b].title}" and its activities will be removed from this week.`, 'Remove', true).then((ok) => ok && go());
  };
  return (
    <View style={{ gap: 8 }}>
      <SectionTitle k="routines" />
      {week.routines.map((r, b) => (
        <View key={r.id} style={{ borderTopWidth: 2.5, borderBottomWidth: 2.5, borderColor: INK }} className="py-2">
          <View className="flex-row items-center mb-1.5" style={{ gap: 6 }}>
            <Pressable className="flex-1" onPress={() => openTyping({ title: 'Routine name', initial: r.title, placeholder: 'e.g. gym, study, cooking', onSubmit: (t) => act.renameRoutine(b, t) })}>
              <T className="text-[18px]">{r.title || 'routine name'}</T>
            </Pressable>
            <Text className="font-mono text-[8.5px] text-paper-mute">○ = once/week</Text>
            {week.routines.length > 1 && <Pressable onPress={() => removeRow(b)} hitSlop={8}><Text className="font-mono-b text-[11px] text-paper-mute">✕</Text></Pressable>}
          </View>
          <View style={{ gap: 8 }}>
            {r.exercises.map((ex, e) => (
              <View key={ex.id} className="flex-row items-center">
                <Pressable onPress={() => setUi({ gym: { b, id: ex.id } })} className="flex-row items-center flex-1" style={{ gap: 6 }}>
                  {ex.ink.length ? <InkThumb strokes={ex.ink} srcW={240} srcH={240} w={34 * k} h={34 * k} /> : <StickFigure icon={ex.icon} size={30 * k} />}
                  <View className="flex-1">
                    <T className="leading-[14px]"><Text style={{ fontSize: 13 * k }}>{ex.label}</Text></T>
                    <Text className="font-mono-b text-[10px] text-paper-mute">{ex.sets}×{ex.reps}</Text>
                  </View>
                </Pressable>
                <View className="flex-row flex-wrap justify-end" style={{ gap: 4, maxWidth: 80 }}>
                  {ex.dots.map((d, i) => <Dot key={i} on={d} size={14} onPress={() => act.toggleGymDot(b, e, i)} />)}
                </View>
              </View>
            ))}
          </View>
          {r.exercises.length < MAX_GYM && (
            <Pressable onPress={() => setUi({ gym: { b, id: 'new' } })} className="mt-1.5 self-start" style={{ borderBottomWidth: 1, borderStyle: 'dashed', borderColor: INK }}>
              <T className="text-[12.5px]">+ add activity ({r.exercises.length}/{MAX_GYM})</T>
            </Pressable>
          )}
        </View>
      ))}
      {week.routines.length < MAX_ROUTINES && (
        <Pressable onPress={act.addRoutine} className="self-start" style={{ borderBottomWidth: 1, borderStyle: 'dashed', borderColor: INK }}>
          <T className="text-[12.5px]">+ add another routine row ({week.routines.length}/{MAX_ROUTINES})</T>
        </Pressable>
      )}
    </View>
  );
}

/** Permanent blank space (same on every week). Double-tap to write anything — it opens the typing tab. */
function ScratchBlock({ cfg }: { cfg: BlockCfg }) {
  const { scratch, setScratch } = useApp();
  const lastTap = useRef(0);
  const minH = { S: 70, M: 120, L: 230 }[cfg.size];
  const edit = () => openTyping({ title: 'Permanent notes', multiline: true, initial: scratch, live: true, submitLabel: 'Done', onLive: setScratch, placeholder: 'Write anything…' });
  return (
    <View>
      <SectionTitle k="scratch" />
      <View style={{ minHeight: minH, borderWidth: 1, borderStyle: 'dashed', borderColor: '#D1D5DB', borderRadius: 6 }} className="p-1.5">
        <Pressable style={{ flex: 1, minHeight: minH - 16 }} onPress={() => { const n = Date.now(); if (n - lastTap.current < 350) edit(); lastTap.current = n; }}>
          {scratch ? <T className="text-[14px] leading-[20px]">{scratch}</T> : <Text className="font-mono text-[9px]" style={{ color: '#D1D5DB' }}>double-tap to write ✎</Text>}
        </Pressable>
      </View>
    </View>
  );
}

/** Permanent upcoming events with an optional date (CTF, hackathon…). Dates are a countdown, never "overdue". */
function EventsBlock({ cfg }: { cfg: BlockCfg }) {
  const { events, addEvent, toggleEvent, deleteEvent, label } = useApp();
  const k = KS[cfg.size];
  const sorted = [...events].sort((x, y) => Number(x.done) - Number(y.done) || (x.date || '9999').localeCompare(y.date || '9999'));
  return (
    <View>
      <View className="flex-row items-center">
        <View style={openRight} className="px-2 py-0.5 bg-white"><T className="text-[13px]">{label('events')}</T></View>
        <View className="flex-1" style={{ borderBottomWidth: 2, borderColor: INK }} />
      </View>
      <View className="mt-1" style={{ gap: 5 }}>
        {sorted.map((u) => (
          <View key={u.id} className="flex-row items-center" style={{ gap: 6 }}>
            <Pressable onPress={() => toggleEvent(u.id)} className="flex-1 flex-row items-center justify-between" style={{ gap: 6 }}>
              <View className="flex-1">
                <T className={`leading-[15px] ${u.done ? 'line-through text-paper-mute' : ''}`}><Text style={{ fontSize: 13 * k }}>- {u.title}</Text></T>
                {!!u.date && <Text className="font-mono text-[9.5px] text-paper-mute">{eventWhen(u.date)}</Text>}
              </View>
              <Dot on={u.done} size={13} />
            </Pressable>
            <Pressable onPress={() => deleteEvent(u.id)} hitSlop={8}><Text className="font-mono-b text-[10px] text-paper-mute">✕</Text></Pressable>
          </View>
        ))}
      </View>
      <Pressable className="mt-1.5 py-0.5" style={{ borderBottomWidth: 1, borderStyle: 'dashed', borderColor: INK }}
        onPress={() => openTyping({ title: 'New event', placeholder: 'Name (e.g. CTF finals, Hackathon)', hint: 'Date is optional: 12-25 or 2027-03-08', extra: { placeholder: 'Date (12-25 or 2027-03-08)' }, submitLabel: 'Add event', onSubmit: (t, d) => addEvent(d ? `${t} ${d}` : t) })}>
        <Text className="font-hand text-[13px]" style={{ color: '#6B7280' }}>+ event (name + date)</Text>
      </Pressable>
    </View>
  );
}

function DayColumn({ idx, last }: { idx: number; last: boolean }) {
  const { week, dayIdx, selectDay, act, label } = useApp();
  const d = week.days[idx];
  const date = dayDates(week.key)[idx];
  const sel = idx === dayIdx;
  const today = dayStatus(week.key, idx) === 'today';
  const ref = useDropTarget(`day${idx}`, 'task', (p) => {
    if (p.type === 'task') { act.moveTask(p.loc, p.id, { k: 'day', i: idx }); selectDay(idx); }
  });
  return (
    <View ref={ref} collapsable={false} style={{ flex: 1, borderRightWidth: last ? 0 : 1.5, borderColor: INK, backgroundColor: sel ? 'rgba(17,17,17,0.05)' : 'transparent' }}>
      <Pressable onPress={() => selectDay(idx)} style={{ borderBottomWidth: 2, borderColor: INK, backgroundColor: today ? INK : sel ? '#E5E7EB' : 'transparent' }} className="items-center py-0.5">
        <Text className="font-mono-b text-[11px]" style={{ color: today ? '#fff' : INK }}>{date.getDate()}</Text>
        <Text className="font-hand text-[13px]" style={{ color: today ? '#fff' : INK }}>{CN[idx]}</Text>
      </Pressable>
      <View className="flex-1 p-1 justify-between">
        <View style={{ gap: 6 }}>
          {d.h && (
            <View style={{ borderWidth: 1.5, borderColor: INK }} className="rounded px-1 py-0.5 bg-white">
              <Text className="font-mono-b text-[8.5px] text-paper-ink">{label('hTag')}</Text>
              <TaskRow loc={{ k: 'h', i: idx }} task={d.h} size={10.5} />
            </View>
          )}
          {d.normalTasks.map((t) => <TaskRow key={t.id} loc={{ k: 'day', i: idx }} task={t} size={10.5} />)}
        </View>
        <PaperInput placeholder="+" onAdd={(t) => act.addTasks(idx, t)} />
      </View>
    </View>
  );
}

function RingBlock() {
  const { label } = useApp();
  return (
    <View className="flex-row items-center" style={{ gap: 8 }}>
      <Draggable payload={{ type: 'ring' }}>
        <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 3, borderColor: INK, backgroundColor: '#fff' }} />
      </Draggable>
      <T className="text-[11px] flex-1 leading-[13px]">{label('ring')}</T>
    </View>
  );
}

function HeaderBlock({ cfg }: { cfg: BlockCfg }) {
  const { header, setHeader, headerMode, setHeaderMode, pen, label } = useApp();
  const minH = { S: 36, M: 58, L: 120 }[cfg.size];
  return (
    <View style={handBox} className="p-1.5 bg-white/90">
      <View className="flex-row items-center justify-between">
        <T className="text-[13px] underline">{label('header')}</T>
        <View className="flex-row" style={{ gap: 4 }}>
          {([['draw', '✎'], ['eraser', '⌫']] as const).map(([m, l]) => (
            <Pressable key={m} onPress={() => setHeaderMode(headerMode === m ? 'off' : m)}
              style={{ borderWidth: 1.2, borderColor: INK, backgroundColor: headerMode === m ? INK : '#fff' }} className="px-1.5 rounded">
              <Text className="font-mono-b text-[11px]" style={{ color: headerMode === m ? '#fff' : INK }}>{l}</Text></Pressable>))}
          {headerMode !== 'off' && <Pressable onPress={() => setHeaderMode('off')} style={{ borderWidth: 1.2, borderColor: INK }} className="px-1.5 rounded"><Text className="font-mono-b text-[11px] text-paper-ink">✓</Text></Pressable>}
        </View>
      </View>
      <View style={{ minHeight: minH }}>
        <TextInput multiline value={header.text} onChangeText={(v: string) => setHeader({ text: v })} placeholder="Your motivation… type it or doodle over it ✎"
          placeholderTextColor="#9CA3AF" className="font-hand text-[14px] text-paper-ink" style={{ lineHeight: 20, padding: 0, minHeight: minH, textAlignVertical: 'top' }} />
        <InkCanvas strokes={header.ink} onChange={(s) => setHeader({ ink: s })} tool={headerMode === 'off' ? 'type' : headerMode} color={pen.color} hl={pen.hl} />
      </View>
    </View>
  );
}

function DaysBlock({ cfg }: { cfg: BlockCfg }) {
  const { week } = useApp();
  const vis = visibleDays(week.key);
  return (
    <View>
      <SectionTitle k="days" />
      <View className="flex-row bg-white/90" style={{ borderWidth: 2, borderColor: INK, minHeight: { S: 260, M: 430, L: 580 }[cfg.size] }}>
        {vis.map((i, n) => <DayColumn key={i} idx={i} last={n === vis.length - 1} />)}
      </View>
    </View>
  );
}

function NorthStarBlock({ cfg }: { cfg: BlockCfg }) {
  const { data, act, label, setUi } = useApp();
  const k = KS[cfg.size];
  return (
    <View style={{ borderTopWidth: 2.5, borderColor: INK }} className="pt-1.5">
      <View className="flex-row items-center justify-between mb-1">
        <View style={openBottom} className="px-2 py-0.5 bg-white"><T className="text-[13px]">{label('northstar')}</T></View>
        <Pressable onPress={() => setUi({ northstar: true })} hitSlop={8}><T className="text-[12px]">✎ edit</T></Pressable>
        <Svg width={18} height={18} viewBox="0 0 24 24">
          <Circle cx="12" cy="12" r="9" stroke={INK} strokeWidth={1.8} fill="none" />
          <Polygon points="12 3 14.2 9.8 21 12 14.2 14.2 12 21 9.8 14.2 3 12 9.8 9.8 12 3" stroke={INK} strokeWidth={1.8} fill="none" strokeLinejoin="round" />
        </Svg>
      </View>
      <View className="items-center">
        {data.northStar.map((n, i) => (
          <React.Fragment key={n.id}>
            <Pressable onPress={() => act.cycleNorthStar(n.id)} style={[handOval, { minWidth: 112 * k }]} className="px-3 py-0.5 flex-row items-center justify-center">
              <T className="mr-1.5"><Text style={{ fontSize: 13 * k }}>{n.label}</Text></T><Dot on={n.status === 'done'} half={n.status === 'active'} size={11} />
            </Pressable>
            {i < data.northStar.length - 1 && <Text className="font-mono-b text-[11px] text-paper-ink leading-[12px]">↓</Text>}
          </React.Fragment>
        ))}
        {data.northInk.length > 0 && (
          <Pressable onPress={() => setUi({ northstar: true })} style={{ marginTop: 6, borderTopWidth: 1.2, borderColor: INK, paddingTop: 4 }}>
            <InkThumb strokes={data.northInk} srcW={340} srcH={220} w={Math.round(190 * k)} h={Math.round(123 * k)} />
          </Pressable>)}
      </View>
    </View>
  );
}

function BlockBody({ cfg }: { cfg: BlockCfg }) {
  switch (cfg.type) {
    case 'board': return <BoardBlock cfg={cfg} />;
    case 'routines': return <RoutinesBlock cfg={cfg} />;
    case 'scratch': return <ScratchBlock cfg={cfg} />;
    case 'events': return <EventsBlock cfg={cfg} />;
    case 'ring': return <RingBlock />;
    case 'header': return <HeaderBlock cfg={cfg} />;
    case 'days': return <DaysBlock cfg={cfg} />;
    case 'northstar': return <NorthStarBlock cfg={cfg} />;
    default: return <CustomBlock cfg={cfg} />;
  }
}

/** One scrollable column of blocks (order, size, hidden state and names all come from the layout). */
function Column({ col, width, pad }: { col: 'left' | 'center'; width: number; pad: number }) {
  const { data, editLayout, setUi } = useApp();
  const [locked, setLocked] = useState(false);
  return (
    <ScrollLock.Provider value={setLocked}>
      <ScrollView
        scrollEnabled={!locked} nestedScrollEnabled showsVerticalScrollIndicator
        style={{ width, height: SPREAD_H, flexGrow: 0, borderRightWidth: col === 'left' ? 2 : 0, borderColor: INK }}
        contentContainerStyle={{ paddingHorizontal: pad, paddingVertical: 8, minHeight: SPREAD_H - 4, gap: 10 }}
      >
        {data.layout[col].map((cfg) => <BlockFrame key={cfg.id} col={col} cfg={cfg}><BlockBody cfg={cfg} /></BlockFrame>)}
        {editLayout && (
          <Pressable onPress={() => setUi({ addBlock: col })} style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#6366F1', borderRadius: 6, padding: 8, alignItems: 'center' }}>
            <Text className="font-mono-b text-[11px]" style={{ color: '#4338CA' }}>＋ add a block here</Text>
          </Pressable>
        )}
      </ScrollView>
    </ScrollLock.Provider>
  );
}
const LeftColumn = () => <Column col="left" width={288} pad={10} />;
const CenterColumn = () => <Column col="center" width={412} pad={10} />;

/* ------------------------------- PAGE LAYER ------------------------------ */
/** Sticky note: drag it by the top strip, edit the text below. */
function StickyNote({ s }: { s: Sticky }) {
  const { act } = useApp();
  const zoom = useZoom();
  const [pos, setPos] = useState({ x: s.x, y: s.y });
  const posRef = useRef(pos); posRef.current = pos;
  const grab = useRef<{ dx: number; dy: number } | null>(null);
  useEffect(() => { if (!grab.current) setPos({ x: s.x, y: s.y }); }, [s.x, s.y]);
  return (
    <View style={{ position: 'absolute', left: pos.x, top: pos.y, width: 120, minHeight: 78, backgroundColor: '#FEF08A', transform: [{ rotate: '-2deg' }], shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 3, shadowOffset: { width: 1, height: 2 }, elevation: 3 }}>
      <View style={{ height: 20, backgroundColor: 'rgba(161,98,7,0.18)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 5 }}>
        <View style={{ flex: 1, height: 20, justifyContent: 'center' }}
          onStartShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
          onResponderGrant={(e) => { zoom.refreshOrigin(); const p = zoom.toDesign(e.nativeEvent.pageX, e.nativeEvent.pageY); grab.current = { dx: p.x - posRef.current.x, dy: p.y - posRef.current.y }; }}
          onResponderMove={(e) => { if (!grab.current) return; const p = zoom.toDesign(e.nativeEvent.pageX, e.nativeEvent.pageY); setPos({ x: p.x - grab.current.dx, y: p.y - grab.current.dy }); }}
          onResponderRelease={() => { if (grab.current) act.moveSticky(s.id, posRef.current.x, posRef.current.y); grab.current = null; }}
          onResponderTerminate={() => { grab.current = null; }}>
          <Text className="font-mono-b text-[10px] text-paper-ink">⠿ drag</Text>
        </View>
        <Pressable onPress={() => act.removeSticky(s.id)} hitSlop={8}><Text className="font-mono-b text-[11px] text-paper-ink">✕</Text></Pressable>
      </View>
      {Platform.OS === 'web' ? (
        <TextInput multiline value={s.text} onChangeText={(v) => act.setStickyText(s.id, v)} placeholder="note…" placeholderTextColor="#A16207"
          className="font-hand text-[14px] text-paper-ink" style={{ padding: 5, minHeight: 54, textAlignVertical: 'top' }} />
      ) : (
        <Pressable style={{ padding: 5, minHeight: 54 }} onPress={() => openTyping({ title: 'Sticky note', multiline: true, initial: s.text, live: true, submitLabel: 'Done', onLive: (v) => act.setStickyText(s.id, v) })}>
          <Text className="font-hand text-[14px] text-paper-ink" style={{ color: s.text ? undefined : '#A16207' }}>{s.text || 'tap to write…'}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** Everything you scribble on the page itself: pen/highlighter doodles, stamps, sticky notes. */
function PageLayer() {
  const { week, act, inkTool, pen, stamp, headerMode } = useApp();
  const zoom = useZoom();
  const placing = headerMode === 'off' && (inkTool === 'stamp' || inkTool === 'note');
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, top: 0, width: SPREAD_W, height: SPREAD_H }}>
      <InkCanvas strokes={week.doodle} onChange={act.setDoodle} tool={headerMode !== 'off' ? 'type' : inkTool} color={pen.color} hl={pen.hl} />
      {week.stamps.map((s) => (
        <Pressable key={s.id} disabled={inkTool !== 'eraser'} onPress={() => act.removeStamp(s.id)} style={{ position: 'absolute', left: s.x - 16, top: s.y - 18 }}>
          <Text style={{ fontSize: 30 }}>{s.ch}</Text>
        </Pressable>
      ))}
      {week.stickies.map((s) => <StickyNote key={s.id} s={s} />)}
      {placing && (
        <Pressable style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}
          onPress={(e: any) => {
            // page coordinates -> design coordinates (works at any pan/zoom, on phone and browser)
            const { x, y } = zoom.toDesign(e.nativeEvent.pageX, e.nativeEvent.pageY);
            if (inkTool === 'stamp') act.addStamp(x, y, stamp); else act.addSticky(x, y);
          }} />
      )}
    </View>
  );
}

/* --------------------------------- SPREAD -------------------------------- */
function Spread() {
  const { flipCount, dir, flipWeek, settings } = useApp();
  const root = useRef<any>(null);
  const rot = useSharedValue(0), op = useSharedValue(1);
  useEffect(() => {
    if (!flipCount) return;
    const e = Easing.out(Easing.cubic);
    rot.value = withSequence(withTiming(-14 * dir, { duration: 140, easing: e }), withTiming(0, { duration: 220, easing: e }));
    op.value = withSequence(withTiming(0.45, { duration: 140 }), withTiming(1, { duration: 220 }));
  }, [flipCount]);
  const style = useAnimatedStyle(() => ({ opacity: op.value, transform: [{ perspective: 1600 }, { rotateY: `${rot.value}deg` }] }));

  return (
    <Animated.View style={[{ width: SPREAD_W, height: SPREAD_H }, style]}>
      <View ref={root} collapsable={false} style={{ width: SPREAD_W, height: SPREAD_H, backgroundColor: '#fff', flexDirection: 'row' }}>
        <RuledBg height={SPREAD_H} width={SPREAD_W} variant={settings.paper} />
        <DragProvider rootRef={root}>
          <LeftColumn />
          <CenterColumn />
          <View style={{ width: 10, backgroundColor: 'rgba(17,17,17,0.14)' }} />
          <PageLayer />
        </DragProvider>
        {settings.cream && <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: 'rgba(240,214,150,0.28)' }} />}
        {/* fold-down corner: tap to turn to the next week */}
        <Pressable onPress={() => flipWeek(1)} hitSlop={6} style={{ position: 'absolute', right: 0, bottom: 0, width: 52, height: 52 }}>
          <Svg width={52} height={52} viewBox="0 0 52 52">
            <Polygon points="52,2 2,52 52,52" fill="#E5E7EB" stroke={INK} strokeWidth={1.6} />
            <Polygon points="52,2 20,20 2,52" fill="#fff" stroke={INK} strokeWidth={1.6} />
            <SvgLine x1="28" y1="40" x2="44" y2="30" stroke={INK} strokeWidth={1} />
          </Svg>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const STAMPS = ['⭐', '❗', '✔', '❓', '❤', '✨'];

export function PaperScreen({ zoom }: { zoom: 'fit' | 'pan' }) {
  const { week, day, dayIdx, inkTool, setInkTool, act, setUi, stamp, setStamp, label, editLayout, setEditLayout } = useApp();
  const tm = useTimers();
  const [open, setOpen] = useState(false);
  const zoomCtl = useRef<ZoomControl | null>(null);
  const tag = `${dayDates(week.key)[dayIdx].getDate()} ${CN[dayIdx]}`;
  const mm = String(Math.floor(tm.heavySec / 60)).padStart(2, '0'), ss = String(tm.heavySec % 60).padStart(2, '0');
  const Tool = ({ id, label }: { id: typeof inkTool; label: string }) => (
    <Pressable onPress={() => setInkTool(id)} className={`px-2.5 py-1 rounded border-[1.5px] border-paper-ink ${inkTool === id ? 'bg-paper-ink' : 'bg-white'}`}>
      <Text className={`font-mono-b text-[11px] ${inkTool === id ? 'text-white' : 'text-paper-ink'}`}>{label}</Text></Pressable>
  );
  return (
    <View className="flex-1 bg-paper-desk">
      <View className="flex-row items-center justify-between px-2 py-1.5 bg-white" style={{ borderBottomWidth: 1, borderColor: '#D1D5DB', gap: 6 }}>
        <Pressable onPress={() => setOpen(true)} className="px-2.5 py-1 rounded border-[1.8px] border-paper-ink bg-paper-ink">
          <Text className="font-mono-b text-[11px] text-white">{`☰ (${label('hTag').replace(/[\[\]]/g, '') || 'H'}) · ${label('spot')} · ${label('log')}`}</Text>
        </Pressable>
        <Pressable onPress={() => setUi({ cover: true })} className="flex-1" hitSlop={4}>
          <Text className="font-hand text-[15px] text-paper-ink text-center" numberOfLines={1}>{week.cover.title ? `📖 ${week.cover.title}` : `📖 ${label('cover')}`}</Text>
        </Pressable>
        <Text className="font-mono-b text-[11px] text-paper-ink">{tag}{day.h ? `  ${mm}:${ss}` : ''}</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="grow-0 bg-white" style={{ borderBottomWidth: 1.5, borderColor: INK }} contentContainerStyle={{ alignItems: 'center', gap: 6, paddingHorizontal: 8, paddingVertical: 5 }}>
        <Pressable onPress={() => zoomCtl.current?.zoomBy(1 / 1.25)} className="px-2.5 py-1 rounded border-[1.5px] border-paper-ink bg-white"><Text className="font-mono-b text-[13px] text-paper-ink">－</Text></Pressable>
        <Pressable onPress={() => zoomCtl.current?.zoomBy(1.25)} className="px-2.5 py-1 rounded border-[1.5px] border-paper-ink bg-white"><Text className="font-mono-b text-[13px] text-paper-ink">＋</Text></Pressable>
        <Tool id="type" label="Type" /><Tool id="move" label="✋ Move" /><Tool id="draw" label="✎ Pen" /><Tool id="eraser" label="Eraser" /><Tool id="stamp" label="⭐ Stamp" /><Tool id="note" label="🗒 Note" />
        {(inkTool === 'draw' || inkTool === 'eraser') && <PenColors />}
        {inkTool === 'stamp' && STAMPS.map((s) => (
          <Pressable key={s} onPress={() => setStamp(s)} className={`px-1 rounded ${stamp === s ? 'bg-paper-desk border border-paper-ink' : ''}`}><Text style={{ fontSize: 22 }}>{s}</Text></Pressable>))}
        <Pressable onPress={() => { act.clearInk(); }} className="px-2.5 py-1 rounded border-[1.5px] border-paper-ink bg-white"><Text className="font-mono-b text-[11px] text-paper-ink">Clear doodles</Text></Pressable>
        <Pressable onPress={() => setEditLayout(!editLayout)} style={{ borderWidth: 1.5, borderColor: '#4338CA', backgroundColor: editLayout ? '#4338CA' : '#fff' }} className="px-2.5 py-1 rounded"><Text className="font-mono-b text-[11px]" style={{ color: editLayout ? '#fff' : '#4338CA' }}>▦ Layout</Text></Pressable>
      </ScrollView>
      {editLayout && (
        <View className="flex-row items-center justify-between px-2 py-1" style={{ backgroundColor: '#EEF2FF', borderBottomWidth: 1, borderColor: '#6366F1', gap: 8 }}>
          <Text className="font-mono text-[10px] flex-1" style={{ color: '#3730A3' }}>Editing layout: ▲▼ move · S M L size · hide · ✎ name</Text>
          <Pressable onPress={() => setUi({ customize: true })} className="px-2 py-0.5 rounded" style={{ borderWidth: 1, borderColor: '#4338CA' }}><Text className="font-mono-b text-[10px]" style={{ color: '#4338CA' }}>🎛 templates…</Text></Pressable>
          <Pressable onPress={() => setEditLayout(false)} className="px-2.5 py-0.5 rounded" style={{ backgroundColor: '#4338CA' }}><Text className="font-mono-b text-[10px] text-white">Done</Text></Pressable>
        </View>
      )}
      <PanZoom cw={SPREAD_W} ch={SPREAD_H} zoom={zoom} panAnywhere={inkTool === 'move'} controlRef={zoomCtl}><Spread /></PanZoom>
      <PaperDrawer open={open} onClose={() => setOpen(false)} />
    </View>
  );
}
