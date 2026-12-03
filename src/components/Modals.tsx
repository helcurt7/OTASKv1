import React, { useEffect, useState } from 'react';
import { ScrollLock } from './scrollLock';
import { ask, notify } from '../lib/dialog';
import { closeTyping, openTyping, useTyping } from '../lib/typing';
import { useKeyboardHeight } from '../lib/keyboard';
import { useWindowDimensions, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Switch, View } from 'react-native';
import { Text, TextInput } from './primitives';
import { useApp, MAX_GYM } from '../store';
import { Template } from '../types';
import { CN, dayDates, weekLabel, iso, eventWhen, visibleDays, weekStartPref, dayIndexOf } from '../lib/dates';
import * as Clipboard from 'expo-clipboard';
import { BUILTIN_TEMPLATES, CUSTOM_TYPES, LABELS, LABEL_DEF, LABEL_NAME } from '../lib/layout';
import { CYBER_THEMES, FONT_CHOICES, INK_CHOICES } from '../lib/look';
import { cancelReminder, scheduleReminder } from '../lib/remind';
import * as DocumentPicker from 'expo-document-picker';
import { aggregate, allRows, inPeriod, toCsv, toHtml } from '../lib/report';
import { readTextFile, shareBackup, shareTextFile, sharePdf } from '../lib/exporter';
import { fmtMinutes, formatTask, isDone, parseLines } from '../lib/parse';
import { getTask } from '../lib/tasks';
import { InkTool, Loc, Stroke } from '../types';
import { InkCanvas } from './InkCanvas';
import { Dot, INK, InkThumb, handBox, PAPER, SOFT, RULE, ONINK, MUTED } from './ui';
import { fmtDur, fmtHMS, remaining, useCooks, useNow, CookTimer } from '../timers';
import { parseIso, weekKeyOf, dayStatus } from '../lib/dates';

const Sheet = ({ children, onClose }: { children: React.ReactNode; onClose: () => void }) => {
  const [locked, setLocked] = useState(false); // drawing in a pad must not scroll the sheet
  const kb = useKeyboardHeight();
  const { height } = useWindowDimensions();
  // Top-aligned, and shorter than the space above the keyboard — whatever you type stays in view.
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1 }}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-start', paddingHorizontal: 18, paddingTop: Platform.OS === 'ios' ? 54 : 28 }}>
        <Pressable onPress={() => {}} style={[handBox, { backgroundColor: PAPER, padding: 14, maxHeight: Math.max(220, height - kb - (Platform.OS === 'ios' ? 80 : 50)), width: '100%', maxWidth: 560, alignSelf: 'center' }]}>
          <ScrollLock.Provider value={setLocked}>
            <ScrollView keyboardShouldPersistTaps="handled" scrollEnabled={!locked}>{children}</ScrollView>
          </ScrollLock.Provider>
        </Pressable>
      </Pressable>
      <TypingOverlay />
      </View>
    </Modal>
  );
};

/** Full-screen sheet; on wide desktop screens the content stays in a readable column. */
const FullPage = ({ children }: { children: React.ReactNode }) => {
  const kb = useKeyboardHeight();
  return (
    <View style={{ flex: 1, backgroundColor: PAPER }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 760, alignSelf: 'center', paddingBottom: kb, paddingTop: Platform.OS === 'ios' ? 50 : Platform.OS === 'android' ? 34 : 0 }}>{children}</View>
      <TypingOverlay />
    </View>
  );
};

const Btn = ({ label, onPress, dark, danger }: { label: string; onPress: () => void; dark?: boolean; danger?: boolean }) => (
  <Pressable onPress={onPress} style={{ borderWidth: 1.8, borderColor: INK, backgroundColor: dark ? INK : PAPER, borderStyle: danger ? 'dashed' : 'solid' }} className="px-3 py-2 rounded">
    <Text className="font-mono-b text-[12px]" style={{ color: dark ? ONINK : INK }}>{label}</Text>
  </Pressable>
);

export const PEN_COLORS = ['#111111', '#2563EB', '#DC2626', '#16A34A'];
/** Pen colors + highlighter — shared by the page toolbar and every pad. */
export function PenColors() {
  const { pen, setPen } = useApp();
  return (
    <View className="flex-row items-center" style={{ gap: 6 }}>
      {PEN_COLORS.map((c) => (
        <Pressable key={c} hitSlop={4} onPress={() => setPen({ color: c, hl: false })}
          style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: c, borderWidth: !pen.hl && pen.color === c ? 3 : 1, borderColor: !pen.hl && pen.color === c ? '#9CA3AF' : PAPER }} />
      ))}
      <Pressable hitSlop={4} onPress={() => setPen({ color: '#FACC15', hl: true })}
        style={{ width: 26, height: 22, borderRadius: 4, backgroundColor: 'rgba(250,204,21,0.6)', borderWidth: pen.hl ? 3 : 1, borderColor: pen.hl ? '#9CA3AF' : PAPER }} />
    </View>
  );
}

/** Fixed-size pen pad (ruled). Strokes are kept in this pad's own coordinates. */
export function InkPad({ strokes, onChange, w, h, guide, hint = 'draw the motion ✎' }: { strokes: Stroke[]; onChange: (s: Stroke[]) => void; w: number; h: number; guide?: boolean; hint?: string }) {
  const { pen, setPen } = useApp();
  const [tool, setTool] = useState<InkTool>('draw');
  return (
    <View>
      <View style={{ width: w, height: h, borderWidth: 1.8, borderColor: INK, backgroundColor: '#fff', alignSelf: 'center', overflow: 'hidden' }}>
        {Array.from({ length: Math.floor(h / 26) }, (_, i) => <View key={i} style={{ position: 'absolute', left: 0, right: 0, top: (i + 1) * 26, height: 1, backgroundColor: RULE }} />)}
        {guide && <Text style={{ position: 'absolute', alignSelf: 'center', top: h / 2 - 12, color: RULE, fontSize: 14 }} className="font-hand">{hint}</Text>}
        <InkCanvas strokes={strokes} onChange={onChange} tool={tool} color={pen.color} hl={pen.hl} />
      </View>
      <View className="flex-row justify-center mt-2 flex-wrap" style={{ gap: 6 }}>
        <PenColors />
        {(['draw', 'eraser'] as const).map((t) => (
          <Pressable key={t} onPress={() => setTool(t)} style={{ borderWidth: 1.5, borderColor: INK, backgroundColor: tool === t ? INK : PAPER }} className="px-3 py-1 rounded">
            <Text className="font-mono-b text-[11px]" style={{ color: tool === t ? ONINK : INK }}>{t === 'draw' ? '✎ Pen' : 'Eraser'}</Text></Pressable>))}
        <Pressable onPress={() => onChange([])} style={{ borderWidth: 1.5, borderColor: INK }} className="px-3 py-1 rounded"><Text className="font-mono-b text-[11px] text-paper-ink">Clear</Text></Pressable>
      </View>
    </View>
  );
}

/* ---- Tap a task: make it [H], rings, handwriting, move, delete ---- */
function TaskSheet() {
  const { ui, week, dayIdx, act, closeUi, setUi } = useApp();
  const s = ui.sheet;
  const task = s ? getTask(week, s.loc, s.id) : undefined;
  const [raw, setRaw] = useState('');
  useEffect(() => { if (task) setRaw(formatTask(task)); }, [s?.id]);
  if (!s || !task) return null;
  const loc: Loc = s.loc;
  const apply = () => { if (raw.trim()) act.setTaskRaw(loc, s.id, raw); };
  const done = () => { apply(); closeUi(); };
  const dates = dayDates(week.key);

  return (
    <Sheet onClose={done}>
      <Text className="font-hand text-[22px] text-paper-ink mb-1">{loc.k === 'h' ? '[H] heavy task' : 'Task'}</Text>
      <TextInput value={raw} onChangeText={setRaw} onEndEditing={apply} placeholder="name  rings  time"
        className="font-hand text-[18px] text-paper-ink border-b-2 border-paper-ink py-1" />
      <Text className="font-mono text-[10px] text-paper-mute mt-1">last number = rings · e.g. "homework 2 45" · "homework 3h 45minute"</Text>

      <View className="flex-row flex-wrap mt-3" style={{ gap: 8 }}>
        {loc.k === 'h'
          ? <Btn label="↩ Remove [H] (back to day)" onPress={() => { act.moveTask(loc, s.id, { k: 'day', i: loc.i }); done(); }} />
          : <Btn dark label={`[H] Make heavy (${dates[loc.k === 'day' ? loc.i : dayIdx].getDate()})`} onPress={() => { apply(); act.makeH(loc, s.id); closeUi(); }} />}
        <Btn label="+ ring" onPress={() => act.addRing(loc, s.id)} />
        <Btn label="− ring" onPress={() => act.removeRing(loc, s.id)} />
        <Btn label="✎ Handwrite" onPress={() => { apply(); setUi({ sheet: null, hand: { loc, id: s.id } }); }} />
        {loc.k !== 'board' && <Btn label="↩ Send to board" onPress={() => { act.moveTask(loc, s.id, { k: 'board' }); closeUi(); }} />}
        <Btn danger label="🗑 Delete" onPress={() => { act.deleteTask(loc, s.id); closeUi(); }} />
      </View>

      <Text className="font-mono-b text-[11px] text-paper-ink mt-3 mb-1">Move to day</Text>
      <View className="flex-row" style={{ gap: 5 }}>
        {dates.map((d, i) => ({ d, i })).filter(({ i }) => visibleDays(week.key).includes(i)).map(({ d, i }) => (
          <Pressable key={i} onPress={() => { act.moveTask(loc, s.id, { k: 'day', i }); closeUi(); }}
            style={{ borderWidth: 1.5, borderColor: INK }} className="w-9 h-9 rounded-full items-center justify-center">
            <Text className="font-mono-b text-[12px] text-paper-ink">{d.getDate()}</Text></Pressable>))}
      </View>
      <Reminder loc={loc} id={s.id} />
      <View className="mt-3"><Btn dark label="Done" onPress={done} /></View>
    </Sheet>
  );
}

/* ---- Optional reminder (off by default) ---- */
function Reminder({ loc, id }: { loc: Loc; id: number }) {
  const { week, act } = useApp();
  const task = getTask(week, loc, id);
  const [hhmm, setHhmm] = useState('');
  if (!task) return null;
  const base = loc.k === 'board' ? new Date() : dayDates(week.key)[loc.i];
  const set = async () => {
    const m = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return notify('Reminder', 'Type a time like 14:30');
    const at = new Date(base.getFullYear(), base.getMonth(), base.getDate(), +m[1], +m[2]);
    if (at.getTime() <= Date.now()) return notify('Reminder', 'That time has already passed.');
    await cancelReminder(task.remindId);
    const nid = await scheduleReminder(task.text, at);
    if (!nid) return notify('Reminder', 'Notifications are not allowed. Enable them in system / browser settings to use reminders.');
    act.setReminder(loc, id, at.getTime(), nid);
  };
  const clear = async () => { await cancelReminder(task.remindId); act.setReminder(loc, id); };
  return (
    <View className="mt-3">
      <Text className="font-mono-b text-[11px] text-paper-ink mb-1">⏰ Reminder <Text className="text-paper-mute">(optional, off by default)</Text></Text>
      {task.remindAt ? (
        <View className="flex-row items-center" style={{ gap: 8 }}>
          <Text className="font-hand text-[16px] text-paper-ink flex-1">{iso(new Date(task.remindAt))} {new Date(task.remindAt).toTimeString().slice(0, 5)}</Text>
          <Btn label="Clear" onPress={clear} />
        </View>
      ) : (
        <View className="flex-row items-center" style={{ gap: 8 }}>
          <TextInput value={hhmm} onChangeText={setHhmm} placeholder="HH:MM" placeholderTextColor="#9CA3AF" keyboardType="numbers-and-punctuation"
            className="font-mono text-[14px] text-paper-ink border-b-2 border-paper-ink py-1 w-20" />
          <Btn label="Set" onPress={set} />
        </View>
      )}
    </View>
  );
}

/* ---- Write a task with the pen instead of typing ---- */
function HandModal() {
  const { ui, week, act, closeUi } = useApp();
  const h = ui.hand;
  const task = h ? getTask(week, h.loc, h.id) : undefined;
  const [ink, setInk] = useState<Stroke[]>([]);
  useEffect(() => { setInk(task?.ink ?? []); }, [h?.id]);
  if (!h || !task) return null;
  return (
    <Sheet onClose={closeUi}>
      <Text className="font-hand text-[22px] text-paper-ink mb-2">Handwrite: {task.text}</Text>
      <InkPad strokes={ink} onChange={setInk} w={280} h={84 * 2} guide />
      <View className="flex-row mt-3" style={{ gap: 8 }}>
        <Btn dark label="Save" onPress={() => { act.setTaskInk(h.loc, h.id, ink); closeUi(); }} />
        <Btn label="Use text only" onPress={() => { act.setTaskInk(h.loc, h.id, []); closeUi(); }} />
      </View>
    </Sheet>
  );
}

/* ---- Gym: a weekly routine. Circles = times this week, sets x reps = the work per session ---- */
const Stepper = ({ value, set, min, max }: { value: number; set: (n: number) => void; min: number; max: number }) => (
  <View className="flex-row items-center" style={{ gap: 8 }}>
    <Btn label="−" onPress={() => set(Math.max(min, value - 1))} />
    <Text className="font-mono-b text-[16px] text-paper-ink w-7 text-center">{value}</Text>
    <Btn label="+" onPress={() => set(Math.min(max, value + 1))} />
  </View>
);

function GymEditor() {
  const { ui, week, act, closeUi } = useApp();
  const g = ui.gym;
  const block = g ? week.routines[g.b] : undefined;
  const ex = g && block && typeof g.id === 'number' ? block.exercises.find((e) => e.id === g.id) : undefined;
  const [label, setLabel] = useState(''), [times, setTimes] = useState(2), [sets, setSets] = useState(3), [reps, setReps] = useState(15), [ink, setInk] = useState<Stroke[]>([]);
  useEffect(() => { setLabel(ex?.label ?? ''); setTimes(ex?.dots.length ?? 2); setSets(ex?.sets ?? 3); setReps(ex?.reps ?? 15); setInk(ex?.ink ?? []); }, [g?.b, g?.id]);
  if (!g || !block) return null;
  const full = g.id === 'new' && block.exercises.length >= MAX_GYM;
  const save = () => { if (g.id === 'new') act.addGym(g.b, label.trim(), times, sets, reps, ink); else act.updateGym(g.b, g.id, label.trim(), times, sets, reps, ink); closeUi(); };
  return (
    <Sheet onClose={closeUi}>
      <Text className="font-hand text-[22px] text-paper-ink">{g.id === 'new' ? 'New' : 'Edit'} · {block.title || 'routine'} <Text className="font-mono text-[11px] text-paper-mute">({block.exercises.length}/{MAX_GYM})</Text></Text>
      {full ? <Text className="font-hand text-[16px] text-paper-ink my-3">Max {MAX_GYM} activities in this row. Delete one to add another.</Text> : (<>
        <TextInput autoFocus={g.id === 'new'} value={label} onChangeText={setLabel} placeholder="e.g. Squat, Deep learning, Pushup" placeholderTextColor="#6B7280" className="font-hand text-[18px] text-paper-ink border-b-2 border-paper-ink py-1 mb-3" />
        <Text className="font-mono-b text-[11px] text-paper-ink mb-1">Times this week → circles (one per session)</Text>
        <Stepper value={times} set={setTimes} min={1} max={7} />
        <Text className="font-mono-b text-[11px] text-paper-ink mt-3 mb-1">Each session: sets × reps</Text>
        <View className="flex-row items-center" style={{ gap: 8 }}>
          <Stepper value={sets} set={setSets} min={1} max={20} />
          <Text className="font-mono-b text-[18px] text-paper-ink">×</Text>
          <Stepper value={reps} set={setReps} min={1} max={200} />
        </View>
        <Text className="font-hand text-[18px] text-paper-ink mt-2">{label || 'Activity'}  {sets}×{reps}  {Array.from({ length: times }, () => '○').join(' ')}</Text>
        <Text className="font-mono-b text-[11px] text-paper-ink mt-3 mb-1">Draw it (stick-man motion, diagram…)</Text>
        <InkPad strokes={ink} onChange={setInk} w={240} h={240} guide />
      </>)}
      <View className="flex-row mt-3" style={{ gap: 8 }}>
        {!full && <Btn dark label="Save" onPress={save} />}
        {typeof g.id === 'number' && <Btn danger label="🗑 Delete" onPress={() => { act.removeGym(g.b, g.id as number); closeUi(); }} />}
        <Btn label="Cancel" onPress={closeUi} />
      </View>
    </Sheet>
  );
}

/* ---- Notepad: every new line is another task ---- */
function NotesModal() {
  const { ui, act, closeUi } = useApp();
  const [text, setText] = useState('');
  useEffect(() => { if (ui.notes === null) setText(''); }, [ui.notes]);
  if (ui.notes === null) return null;
  const n = parseLines(text).length;
  return (
    <Sheet onClose={closeUi}>
      <Text className="font-hand text-[22px] text-paper-ink">📝 Notepad</Text>
      <Text className="font-mono text-[10px] text-paper-mute mb-2">One line = one task. Last number = rings. Then optional time: "cooking 1 30m", "homework 2 45", "essay 3h 45minute".</Text>
      <View style={{ borderWidth: 1.8, borderColor: INK, minHeight: 260 }}>
        {Array.from({ length: 10 }, (_, i) => <View key={i} style={{ position: 'absolute', left: 0, right: 0, top: (i + 1) * 26, height: 1, backgroundColor: RULE }} />)}
        <TextInput multiline autoFocus value={text} onChangeText={setText} placeholder={'cooking\nhomework 2 45\nread paper 3h 45minute'} placeholderTextColor="#9CA3AF"
          className="font-hand text-[17px] text-paper-ink" style={{ lineHeight: 26, minHeight: 260, padding: 6, textAlignVertical: 'top' }} />
      </View>
      <View className="flex-row mt-3" style={{ gap: 8 }}>
        <Btn dark label={`Add ${n} task${n === 1 ? '' : 's'}`} onPress={() => { if (n) act.addTasks(ui.notes!, text); closeUi(); }} />
        <Btn label="Cancel" onPress={closeUi} />
      </View>
    </Sheet>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ borderWidth: 1.5, borderColor: INK, backgroundColor: on ? INK : PAPER }} className="px-3 py-1.5 rounded">
      <Text className="font-mono-b text-[11px]" style={{ color: on ? ONINK : INK }}>{label}</Text></Pressable>
  );
}

function SettingsModal() {
  const { settings, setSetting, closeUi, exportData, importData, importText, getBackup, setUi, startFresh } = useApp();
  const restoreFile = async () => {
    if (!(await ask('Restore from file', 'Replace ALL data here with the chosen backup file?', 'Choose file', true))) return;
    try {
      const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
      if (r.canceled || !r.assets?.[0]) return;
      const ok = importText(await readTextFile(r.assets[0].uri));
      notify(ok ? 'Restored' : 'Nothing restored', ok ? 'Your backup is loaded.' : 'That file is not an otask backup.'); if (ok) closeUi();
    } catch (e) { notify('Restore failed', String(e)); }
  };
  const restore = async () => {
    if (!(await ask('Restore backup', 'Replace ALL data here with the backup text on your clipboard?', 'Replace', true))) return;
    const ok = await importData();
    notify(ok ? 'Restored' : 'Nothing restored', ok ? 'Your backup is loaded.' : 'The clipboard does not hold an otask backup.'); if (ok) closeUi();
  };
  return (
    <Sheet onClose={closeUi}>
      <Text className="font-hand text-[22px] text-paper-ink mb-2">⚙ Settings</Text>
      <View className="flex-row items-center justify-between" style={{ gap: 12 }}>
        <View className="flex-1">
          <Text className="font-hand text-[17px] text-paper-ink">Pre-planning reminder</Text>
          <Text className="font-mono text-[10px] text-paper-mute">A gentle note when you put a task on a future day. Never blocks you.</Text>
        </View>
        <Switch value={settings.preplanNotice} onValueChange={(v) => setSetting('preplanNotice', v)} trackColor={{ true: INK, false: '#D1D5DB' }} thumbColor="#fff" />
      </View>

      <View className="mt-4"><Btn dark label="🎛 Customize page — templates, names, look…" onPress={() => setUi({ settings: false, customize: true })} /></View>
      <Text className="font-hand text-[17px] text-paper-ink mt-4 mb-1">Paper</Text>
      <View className="flex-row flex-wrap" style={{ gap: 6 }}>
        {(['lined', 'dotted', 'grid', 'plain'] as const).map((p) => <Chip key={p} label={p} on={settings.paper === p} onPress={() => setSetting('paper', p)} />)}
      </View>
      <View className="flex-row items-center justify-between mt-3">
        <Text className="font-hand text-[17px] text-paper-ink">Cream paper tint</Text>
        <Switch value={settings.cream} onValueChange={(v) => setSetting('cream', v)} trackColor={{ true: INK, false: '#D1D5DB' }} thumbColor="#fff" />
      </View>

      <View className="flex-row items-center justify-between mt-4" style={{ gap: 12 }}>
        <View className="flex-1">
          <Text className="font-hand text-[17px] text-paper-ink">Weekly backup reminder</Text>
          <Text className="font-mono text-[10px] text-paper-mute">Once a week, offers to save a backup file (to Files, Google Drive, iCloud, WhatsApp…).</Text>
        </View>
        <Switch value={settings.weeklyBackup} onValueChange={(v) => setSetting('weeklyBackup', v)} trackColor={{ true: INK, false: '#D1D5DB' }} thumbColor="#fff" />
      </View>
      <Text className="font-hand text-[17px] text-paper-ink mt-4">Backup</Text>
      <Text className="font-mono text-[10px] text-paper-mute mb-1">Copies everything to the clipboard as text — paste it into Notes or a file to keep it. Works offline.</Text>
      <View className="flex-row flex-wrap mb-2" style={{ gap: 8 }}>
        <Btn dark label="💾 Save backup file" onPress={async () => { if (await shareBackup(getBackup())) setSetting('lastBackup', Date.now()); }} />
        <Btn label="📂 Restore from file" onPress={restoreFile} />
      </View>
      <View className="flex-row flex-wrap" style={{ gap: 8 }}>
        <Btn label="Copy backup" onPress={async () => { await exportData(); notify('Copied', 'Backup copied to the clipboard. Paste it somewhere safe.'); }} />
        <Btn danger label="Restore from clipboard" onPress={restore} />
      </View>
      <Text className="font-hand text-[17px] text-paper-ink mt-4">Start fresh</Text>
      <Text className="font-mono text-[10px] text-paper-mute mb-1">Removes every task, note, event and drawing (including the sample data). Your layout, names and settings stay.</Text>
      <Btn danger label="🧹 Remove all my data" onPress={async () => { if (await ask('Remove all data?', 'This deletes all tasks, notes, events and drawings on this device. Save a backup file first if you might want them back.', 'Remove', true)) { startFresh(); closeUi(); } }} />
      <View className="mt-4"><Btn dark label="Done" onPress={closeUi} /></View>
    </Sheet>
  );
}

/* ---- Week cover page ---- */
function CoverModal() {
  const { week, act, closeUi } = useApp();
  const [title, setTitle] = useState(week.cover.title), [ink, setInk] = useState<Stroke[]>(week.cover.ink);
  return (
    <Sheet onClose={closeUi}>
      <Text className="font-hand text-[22px] text-paper-ink">📖 Week {weekLabel(week.key)} — cover</Text>
      <TextInput value={title} onChangeText={setTitle} placeholder="Name this week…" placeholderTextColor="#6B7280" className="font-hand text-[20px] text-paper-ink border-b-2 border-paper-ink py-1 my-2" />
      <InkPad strokes={ink} onChange={setInk} w={280} h={200} guide />
      <View className="flex-row mt-3" style={{ gap: 8 }}>
        <Btn dark label="Save" onPress={() => { act.setCover(title, ink); closeUi(); }} /><Btn label="Cancel" onPress={closeUi} />
      </View>
    </Sheet>
  );
}

/* ---- Weekly review: only what you did. No scores, no red. ---- */
function ReviewModal() {
  const { week, closeUi, setUi } = useApp();
  const tasks = [...week.bounties, ...week.days.flatMap((d) => [...d.normalTasks, ...(d.h ? [d.h] : [])])];
  const doneTasks = tasks.filter(isDone);
  const rings = tasks.reduce((n, t) => n + t.rings.filter(Boolean).length, 0);
  const mins = doneTasks.reduce((n, t) => n + (t.minutes ?? 0), 0);
  const hBanked = week.days.filter((d) => d.h && isDone(d.h)).length;
  const allEx = week.routines.flatMap((r) => r.exercises);
  const gymDone = allEx.reduce((n, e) => n + e.dots.filter(Boolean).length, 0);
  const gymAll = allEx.reduce((n, e) => n + e.dots.length, 0);
  const kills = week.days.reduce((n, d) => n + d.doneLog.length, 0);
  const stat = (v: string, l: string) => (
    <View style={{ borderWidth: 1.8, borderColor: INK, minWidth: 96 }} className="rounded px-2 py-1.5 items-center">
      <Text className="font-mono-b text-[18px] text-paper-ink">{v}</Text><Text className="font-mono text-[9px] text-paper-mute text-center">{l}</Text>
    </View>
  );
  return (
    <Sheet onClose={closeUi}>
      <Text className="font-hand text-[22px] text-paper-ink">📊 Week {weekLabel(week.key)}{week.cover.title ? ` · ${week.cover.title}` : ''}</Text>
      <View className="flex-row flex-wrap mt-2" style={{ gap: 8 }}>
        {stat(String(hBanked), '[H] banked')}{stat(`${doneTasks.length}`, 'tasks finished')}{stat(String(rings), 'rings filled')}
        {stat(mins ? `${Math.floor(mins / 60)}h${mins % 60}m` : '—', 'focused time')}{stat(`${gymDone}/${gymAll}`, 'routine circles')}{stat(String(kills), 'kills logged')}
      </View>
      <Text className="font-mono-b text-[11px] text-paper-ink mt-3 mb-1">Days</Text>
      {week.days.map((d, i) => (
        <View key={i} className="flex-row items-start py-1" style={{ gap: 8, borderBottomWidth: 1, borderColor: RULE }}>
          <Text className="font-mono-b text-[11px] text-paper-ink w-12">{dayDates(week.key)[i].getDate()} {CN[i]}</Text>
          <Text className="text-[16px] w-6">{d.mood || '·'}</Text>
          <Text className="font-hand text-[15px] text-paper-ink flex-1">{d.reflect || (d.h ? `[H] ${d.h.text}` : '')}</Text>
        </View>
      ))}
      <View className="flex-row mt-3" style={{ gap: 8 }}>
        <Btn dark label="📈 Month & year report" onPress={() => setUi({ review: false, report: true })} /><Btn label="Close" onPress={closeUi} />
      </View>
    </Sheet>
  );
}

/* ---- Month & year report, exportable as CSV / PDF ---- */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function ReportModal() {
  const { data, closeUi } = useApp();
  const now = new Date();
  const [mode, setMode] = useState<'month' | 'year'>('month');
  const [y, setY] = useState(now.getFullYear()), [mo, setMo] = useState(now.getMonth());
  const rows = allRows(data);
  const prefix = mode === 'month' ? `${y}-${String(mo + 1).padStart(2, '0')}` : String(y);
  const period = inPeriod(rows, prefix);
  const a = aggregate(period);
  const title = mode === 'month' ? `${MONTHS[mo]} ${y}` : `Year ${y}`;
  const step = (d: number) => {
    if (mode === 'year') return setY(y + d);
    const m = mo + d; if (m < 0) { setMo(11); setY(y - 1); } else if (m > 11) { setMo(0); setY(y + 1); } else setMo(m);
  };
  const stat = (v: string, l: string) => (
    <View style={{ borderWidth: 1.8, borderColor: INK, minWidth: 96 }} className="rounded px-2 py-1.5 items-center">
      <Text className="font-mono-b text-[18px] text-paper-ink">{v}</Text><Text className="font-mono text-[9px] text-paper-mute text-center">{l}</Text>
    </View>
  );
  return (
    <Sheet onClose={closeUi}>
      <Text className="font-hand text-[22px] text-paper-ink">📈 Report</Text>
      <View className="flex-row mt-1 mb-2" style={{ gap: 6 }}>
        <Chip label="Month" on={mode === 'month'} onPress={() => setMode('month')} /><Chip label="Year" on={mode === 'year'} onPress={() => setMode('year')} />
      </View>
      <View className="flex-row items-center justify-between mb-2">
        <Btn label="‹" onPress={() => step(-1)} /><Text className="font-hand text-[20px] text-paper-ink">{title}</Text><Btn label="›" onPress={() => step(1)} />
      </View>
      <View className="flex-row flex-wrap" style={{ gap: 8 }}>
        {stat(String(a.h), '[H] banked')}{stat(`${a.tasksDone}/${a.tasksTotal}`, 'tasks finished')}{stat(String(a.rings), 'rings filled')}
        {stat(a.minutes ? `${Math.floor(a.minutes / 60)}h${a.minutes % 60}m` : '—', 'focused time')}{stat(`${a.gymDone}/${a.gymTotal}`, 'routine circles')}{stat(String(a.activeDays), 'active days')}
      </View>
      <Text className="font-mono-b text-[11px] text-paper-ink mt-3 mb-1">{mode === 'month' ? 'Days' : 'Months'}</Text>
      {mode === 'month'
        ? period.filter((r) => r.kills || r.tasksTotal || r.h).map((r) => (
          <View key={r.date} className="flex-row items-center py-1" style={{ gap: 8, borderBottomWidth: 1, borderColor: RULE }}>
            <Text className="font-mono-b text-[11px] text-paper-ink w-14">{r.date.slice(8)} {r.weekday}</Text>
            <Text className="text-[15px] w-6">{r.mood || '·'}</Text>
            <Text className="font-hand text-[14px] text-paper-ink flex-1" numberOfLines={1}>{r.hDone ? '✓ ' : ''}{r.h || '—'}</Text>
            <Text className="font-mono text-[10px] text-paper-mute">{r.tasksDone}/{r.tasksTotal}</Text>
          </View>))
        : MONTHS.map((n, i) => {
          const m = aggregate(inPeriod(rows, `${y}-${String(i + 1).padStart(2, '0')}`));
          return (
            <View key={n} className="flex-row items-center py-1" style={{ gap: 8, borderBottomWidth: 1, borderColor: RULE }}>
              <Text className="font-hand text-[15px] text-paper-ink w-24">{n}</Text>
              <Text className="font-mono text-[10px] text-paper-mute flex-1">[H] {m.h} · tasks {m.tasksDone}/{m.tasksTotal} · {m.activeDays} days</Text>
            </View>);
        })}
      <View className="flex-row flex-wrap mt-3" style={{ gap: 8 }}>
        <Btn dark label="📄 Export PDF" onPress={() => { sharePdf(toHtml(`otask — ${title}`, a, period), `otask-${prefix}.pdf`); }} />
        <Btn label="📊 Export CSV" onPress={() => { shareTextFile(`otask-${prefix}.csv`, toCsv(period), 'text/csv'); }} />
        <Btn label="Close" onPress={closeUi} />
      </View>
    </Sheet>
  );
}

/* ---- Timers: one whole-session timer + any number of blocks, all running together ---- */
function TimerCard({ t, now }: { t: CookTimer; now: number }) {
  const { toggle, reset, remove } = useCooks();
  const rem = remaining(t, now);
  const pct = t.total ? Math.min(1, 1 - rem / t.total) : 0;
  const running = !!t.endAt;
  return (
    <View style={{ borderWidth: t.session ? 2.5 : 1.8, borderColor: INK, padding: 10, marginBottom: 8, backgroundColor: PAPER }} className="rounded">
      <View className="flex-row items-center justify-between">
        <Text className="font-hand text-[18px] text-paper-ink flex-1" numberOfLines={1}>{t.label || (t.session ? 'Session' : 'Timer')}</Text>
        <Text className="font-mono text-[10px] text-paper-mute">{t.session ? 'SESSION · ' : ''}{fmtDur(t.total)}</Text>
      </View>
      <Text className="font-mono-b text-paper-ink" style={{ fontSize: t.session ? 34 : 26 }}>{t.done ? '✓ done' : fmtHMS(rem)}</Text>
      <View style={{ height: 7, borderWidth: 1.5, borderColor: INK, marginVertical: 6 }}><View style={{ height: '100%', width: `${pct * 100}%`, backgroundColor: INK }} /></View>
      <View className="flex-row" style={{ gap: 6 }}>
        <Btn dark={!running} label={running ? '⏸ Pause' : t.done ? '▶ Again' : '▶ Start'} onPress={() => toggle(t.id)} />
        <Btn label="↺ Reset" onPress={() => reset(t.id)} />
        <Btn danger label="✕" onPress={() => remove(t.id)} />
      </View>
    </View>
  );
}

function TimersModal() {
  const { settings, setSetting, closeUi } = useApp();
  const { list, add } = useCooks();
  const now = useNow(list.some((t) => t.endAt));
  const [label, setLabel] = useState(''), [h, setH] = useState('1'), [m, setM] = useState('30'), [custom, setCustom] = useState(''), [newPreset, setNewPreset] = useState('');
  const [edit, setEdit] = useState(false);
  const presets = [...settings.timerPresets].sort((x, y) => x - y);
  const num = (s: string) => Math.max(0, parseInt(s.replace(/\D/g, '') || '0', 10));
  const order = (t: CookTimer) => (t.session ? 0 : 10) + (t.endAt ? 0 : t.done ? 3 : 1);
  const sorted = [...list].sort((x, y) => order(x) - order(y) || remaining(x, now) - remaining(y, now));
  const addPreset = () => {
    const v = num(newPreset); if (v < 1 || v > 600 || settings.timerPresets.includes(v)) return setNewPreset('');
    setSetting('timerPresets', [...settings.timerPresets, v]); setNewPreset('');
  };
  return (
    <Modal animationType="slide" onRequestClose={closeUi}>
      <FullPage>
        <View className="flex-row items-center justify-between px-3 pb-2" style={{ borderBottomWidth: 2.5, borderColor: INK }}>
          <Pressable onPress={closeUi} hitSlop={8}><Text className="font-mono-b text-[13px] text-paper-ink">✕ Close</Text></Pressable>
          <Text className="font-hand text-[22px] text-paper-ink">⏲ timers</Text>
          <Text className="font-mono text-[10px] text-paper-mute w-14 text-right">{list.filter((t) => t.endAt).length} running</Text>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 14, paddingBottom: 60 }}>
          <TextInput value={label} onChangeText={setLabel} placeholder="name (optional): rice, sauce, study block…" placeholderTextColor="#9CA3AF"
            className="font-hand text-[18px] text-paper-ink border-b-2 border-paper-ink py-1" />

          <Text className="font-hand text-[19px] text-paper-ink mt-4">Whole session</Text>
          <Text className="font-mono text-[10px] text-paper-mute mb-1">one big timer that keeps ticking while your blocks run inside it</Text>
          <View className="flex-row items-center" style={{ gap: 8 }}>
            <TextInput value={h} onChangeText={setH} keyboardType="number-pad" className="font-mono-b text-[18px] text-paper-ink border-b-2 border-paper-ink w-10 text-center" /><Text className="font-mono text-[12px] text-paper-ink">h</Text>
            <TextInput value={m} onChangeText={setM} keyboardType="number-pad" className="font-mono-b text-[18px] text-paper-ink border-b-2 border-paper-ink w-10 text-center" /><Text className="font-mono text-[12px] text-paper-ink">min</Text>
            <Btn dark label="▶ Start session" onPress={() => { add(label, num(h) * 3600 + num(m) * 60, true); setLabel(''); }} />
          </View>

          <View className="flex-row items-center justify-between mt-5">
            <Text className="font-hand text-[19px] text-paper-ink">Blocks <Text className="font-mono text-[10px] text-paper-mute">tap = start (minutes)</Text></Text>
            <Pressable onPress={() => setEdit((e) => !e)}><Text className="font-mono-b text-[11px] text-paper-ink underline">{edit ? 'done' : '✎ edit presets'}</Text></Pressable>
          </View>
          <View className="flex-row flex-wrap mt-1" style={{ gap: 6 }}>
            {presets.map((p) => (
              <Pressable key={p} onPress={() => (edit ? setSetting('timerPresets', settings.timerPresets.filter((x) => x !== p)) : add(label, p * 60, false))}
                style={{ borderWidth: 1.8, borderColor: INK, backgroundColor: edit ? SOFT : PAPER, borderStyle: edit ? 'dashed' : 'solid' }} className="px-3 py-1.5 rounded">
                <Text className="font-mono-b text-[13px] text-paper-ink">{edit ? '✕ ' : ''}{p}</Text></Pressable>
            ))}
          </View>
          <View className="flex-row items-center mt-2" style={{ gap: 8 }}>
            <TextInput value={custom} onChangeText={setCustom} keyboardType="number-pad" placeholder="custom min" placeholderTextColor="#9CA3AF" className="font-mono text-[14px] text-paper-ink border-b-2 border-paper-ink w-24" />
            <Btn label="▶ Start" onPress={() => { add(label, num(custom) * 60, false); setCustom(''); }} />
            <TextInput value={newPreset} onChangeText={setNewPreset} keyboardType="number-pad" placeholder="new preset" placeholderTextColor="#9CA3AF" className="font-mono text-[14px] text-paper-ink border-b border-dashed border-paper-ink w-20" />
            <Btn label="+ save" onPress={addPreset} />
          </View>

          <View className="mt-5">
            {sorted.map((t) => <TimerCard key={t.id} t={t} now={now} />)}
            {!sorted.length && <Text className="font-hand text-[16px] text-paper-mute">No timers yet — start a session or tap a block above. They all run together, and ring when done (even with the app closed).</Text>}
          </View>
        </ScrollView>
      </FullPage>
    </Modal>
  );
}

/* ---- Calendar: what you did each day, plus details ---- */
function CalendarModal() {
  const { data, events, addEvent, goTo, closeUi } = useApp();
  const today = iso(new Date());
  const [y, setY] = useState(new Date().getFullYear()), [mo, setMo] = useState(new Date().getMonth()), [sel, setSel] = useState(today);
  const [evText, setEvText] = useState('');
  const rows = allRows(data);
  const byDate: Record<string, ReturnType<typeof allRows>[number]> = {};
  rows.forEach((r) => { byDate[r.date] = r; });
  const evBy: Record<string, number> = {};
  events.forEach((e) => { if (e.date) evBy[e.date] = (evBy[e.date] ?? 0) + 1; });

  const lead = dayIndexOf(new Date(y, mo, 1)), nDays = new Date(y, mo + 1, 0).getDate();
  const cells: (string | null)[] = [...Array.from({ length: lead }, () => null), ...Array.from({ length: nDays }, (_, i) => `${y}-${String(mo + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`)];
  while (cells.length % 7) cells.push(null);
  const step = (d: number) => { const n = mo + d; if (n < 0) { setMo(11); setY(y - 1); } else if (n > 11) { setMo(0); setY(y + 1); } else setMo(n); };
  const agg = aggregate(inPeriod(rows, `${y}-${String(mo + 1).padStart(2, '0')}`));

  const sd = parseIso(sel), wkKey = weekKeyOf(sd), idx = dayIndexOf(sd);
  const day = data.weeks[wkKey]?.days[idx];
  const dayEvents = events.filter((e) => e.date === sel);
  const tasks = day ? [...(day.h ? [day.h] : []), ...day.normalTasks] : [];
  const empty = !day || (!tasks.length && !day.doneLog.length && !day.reflect && !day.mood && !day.onTheSpot.length && !day.energyInk.length);

  return (
    <Modal animationType="slide" onRequestClose={closeUi}>
      <FullPage>
        <View className="flex-row items-center justify-between px-3 pb-2" style={{ borderBottomWidth: 2.5, borderColor: INK }}>
          <Pressable onPress={closeUi} hitSlop={8}><Text className="font-mono-b text-[13px] text-paper-ink">✕ Close</Text></Pressable>
          <Text className="font-hand text-[22px] text-paper-ink">📅 calendar</Text>
          <Pressable onPress={() => { const n = new Date(); setY(n.getFullYear()); setMo(n.getMonth()); setSel(today); }} hitSlop={8}><Text className="font-mono-b text-[12px] text-paper-ink">today</Text></Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
          <View className="flex-row items-center justify-between mb-1">
            <Btn label="‹" onPress={() => step(-1)} /><Text className="font-hand text-[22px] text-paper-ink">{MONTHS[mo]} {y}</Text><Btn label="›" onPress={() => step(1)} />
          </View>
          <Text className="font-mono text-[10px] text-paper-mute text-center mb-2">[H] {agg.h} · tasks {agg.tasksDone}/{agg.tasksTotal} · {agg.activeDays} active days · ● done  ○ planned  ◆ event</Text>
          <View className="flex-row">{CN.map((c) => <Text key={c} className="flex-1 text-center font-hand text-[14px] text-paper-mute">{c}</Text>)}</View>
          <View className="flex-row flex-wrap">
            {cells.map((c, i) => {
              if (!c) return <View key={i} style={{ width: '14.285%', height: 58 }} />;
              const r = byDate[c], done = !!r && (r.kills > 0 || r.tasksDone > 0), planned = !!r && (r.tasksTotal > 0 || !!r.h), ev = evBy[c];
              const isSel = c === sel, isToday = c === today;
              return (
                <Pressable key={c} onPress={() => setSel(c)} style={{ width: '14.285%', height: 58, padding: 2 }}>
                  <View style={{ flex: 1, borderWidth: isSel ? 2.5 : 1, borderColor: isSel ? INK : RULE, borderRadius: 6, alignItems: 'center', paddingTop: 2, backgroundColor: isToday ? SOFT : PAPER }}>
                    <View style={{ minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: isToday ? INK : 'transparent' }}>
                      <Text className="font-mono-b text-[11px]" style={{ color: isToday ? ONINK : INK }}>{+c.slice(8)}</Text></View>
                    <Text style={{ fontSize: 11, lineHeight: 14, color: INK }}>{r?.mood || ''}{done ? '●' : planned ? '○' : ''}{ev ? '◆' : ''}</Text>
                    {!!r?.tasksTotal && <Text className="font-mono text-[8px] text-paper-mute">{r.tasksDone}/{r.tasksTotal}</Text>}
                  </View>
                </Pressable>
              );
            })}
          </View>

          <View style={{ borderTopWidth: 2.5, borderColor: INK }} className="mt-3 pt-2">
            <View className="flex-row items-center justify-between">
              <Text className="font-hand text-[22px] text-paper-ink">{MONTHS[sd.getMonth()].slice(0, 3)} {sd.getDate()} · {CN[idx]}</Text>
              <Text className="font-mono-b text-[10px] text-paper-mute">{dayStatus(wkKey, idx).toUpperCase()}</Text>
            </View>
            {day?.mood ? <Text style={{ fontSize: 24 }}>{day.mood}</Text> : null}
            {!!dayEvents.length && dayEvents.map((e) => <Text key={e.id} className="font-hand text-[16px] text-paper-ink">◆ {e.title} <Text className="font-mono text-[10px] text-paper-mute">{eventWhen(e.date)}</Text></Text>)}
            {day?.h && (
              <View className="mt-1"><Text className="font-mono-b text-[10px] text-paper-mute">[H]</Text>
                <View className="flex-row items-center flex-wrap" style={{ gap: 5 }}><Text className="font-hand text-[17px] text-paper-ink">{day.h.text}</Text>{day.h.rings.map((r, k) => <Dot key={k} on={r} size={12} />)}{!!day.h.minutes && <Text className="font-mono text-[10px] text-paper-mute">⏱ {fmtMinutes(day.h.minutes)}</Text>}</View></View>
            )}
            {day && day.normalTasks.length > 0 && (
              <View className="mt-1"><Text className="font-mono-b text-[10px] text-paper-mute">TASKS</Text>
                {day.normalTasks.map((t) => (
                  <View key={t.id} className="flex-row items-center flex-wrap" style={{ gap: 5 }}>
                    <Text className={`font-hand text-[15px] ${isDone(t) ? 'text-paper-mute line-through' : 'text-paper-ink'}`}>{t.text}</Text>
                    {t.rings.map((r, k) => <Dot key={k} on={r} size={11} />)}{!!t.minutes && <Text className="font-mono text-[10px] text-paper-mute">⏱ {fmtMinutes(t.minutes)}</Text>}
                  </View>))}
              </View>
            )}
            {day && day.doneLog.length > 0 && (
              <View className="mt-2"><Text className="font-mono-b text-[10px] text-paper-mute">DONE LOG · {day.doneLog.length}</Text>
                {day.doneLog.map((k) => <Text key={k.id} className="font-hand text-[15px] text-paper-ink"><Text className="font-mono text-[10px] text-paper-mute">{k.time} </Text>{k.text}</Text>)}</View>
            )}
            {day && day.onTheSpot.length > 0 && (
              <View className="mt-2"><Text className="font-mono-b text-[10px] text-paper-mute">当天</Text>
                {day.onTheSpot.map((s) => <Text key={s.id} className={`font-hand text-[15px] ${s.done ? 'text-paper-mute line-through' : 'text-paper-ink'}`}>• {s.text}</Text>)}</View>
            )}
            {!!day?.reflect && <View className="mt-2"><Text className="font-mono-b text-[10px] text-paper-mute">WHAT WENT WELL</Text><Text className="font-hand text-[16px] text-paper-ink">{day.reflect}</Text></View>}
            {!!day?.energyInk.length && <View className="mt-2"><Text className="font-mono-b text-[10px] text-paper-mute">ENERGY DOODLE</Text><InkThumb strokes={day.energyInk} srcW={320} srcH={110} w={240} h={82} /></View>}
            {empty && !dayEvents.length && <Text className="font-hand text-[16px] text-paper-mute mt-1">Nothing recorded for this day.</Text>}

            <View className="mt-3 flex-row items-center" style={{ gap: 8 }}>
              <TextInput value={evText} onChangeText={setEvText} placeholder="+ event on this date" placeholderTextColor="#9CA3AF" className="flex-1 font-hand text-[16px] text-paper-ink border-b border-dashed border-paper-ink py-1"
                onSubmitEditing={() => { if (evText.trim()) addEvent(`${evText.trim()} ${sel}`); setEvText(''); }} />
              <Btn label="Add" onPress={() => { if (evText.trim()) addEvent(`${evText.trim()} ${sel}`); setEvText(''); }} />
            </View>
            <View className="mt-3"><Btn dark label="Open this day in the planner" onPress={() => { goTo(wkKey, idx); closeUi(); }} /></View>
          </View>
        </ScrollView>
      </FullPage>
    </Modal>
  );
}

/* ---- Search across every week ---- */
function SearchModal() {
  const { data, goTo, closeUi, setUi } = useApp();
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  type Hit = { text: string; where: string; week: string; day: number };
  const hits: Hit[] = [];
  if (needle) {
    Object.values(data.weeks).sort((a, b) => (a.key < b.key ? 1 : -1)).forEach((w) => {
      const add = (text: string, where: string, day = 0) => { if (text && text.toLowerCase().includes(needle) && hits.length < 60) hits.push({ text, where, week: w.key, day }); };
      w.bounties.forEach((t) => add(t.text, 'board'));
      w.upcoming.forEach((u) => add(u.text, 'upcoming'));
      add(w.cover.title, 'cover');
      w.stickies.forEach((s) => add(s.text, 'sticky note'));
      w.days.forEach((d, i) => {
        const dd = `${dayDates(w.key)[i].getDate()} ${CN[i]}`;
        if (d.h) add(d.h.text, `[H] ${dd}`, i);
        d.normalTasks.forEach((t) => add(t.text, dd, i)); d.onTheSpot.forEach((t) => add(t.text, `当天 ${dd}`, i));
        d.doneLog.forEach((k) => add(k.text, `log ${dd}`, i)); add(d.reflect, `reflection ${dd}`, i); add(d.hNotes, `notes ${dd}`, i);
      });
    });
  }
  const noteHits = needle ? data.notes.filter((n) => (n.title + ' ' + n.body).toLowerCase().includes(needle)).slice(0, 20) : [];
  return (
    <Sheet onClose={closeUi}>
      <Text className="font-hand text-[22px] text-paper-ink">🔍 Search</Text>
      <TextInput autoFocus value={q} onChangeText={setQ} placeholder="task, note, log…" placeholderTextColor="#9CA3AF" className="font-hand text-[18px] text-paper-ink border-b-2 border-paper-ink py-1 mb-2" />
      {noteHits.map((n) => (
        <Pressable key={n.id} onPress={() => setUi({ search: false, notepad: n.id })} className="py-1.5" style={{ borderBottomWidth: 1, borderColor: RULE }}>
          <Text className="font-hand text-[16px] text-paper-ink" numberOfLines={1}>{n.title || n.body.split('\n')[0]}</Text>
          <Text className="font-mono text-[10px] text-paper-mute">📝 notepad</Text>
        </Pressable>
      ))}
      {needle && !hits.length && !noteHits.length && <Text className="font-hand text-[15px] text-paper-mute">Nothing found.</Text>}
      {hits.map((h, i) => (
        <Pressable key={i} onPress={() => { goTo(h.week, h.day); closeUi(); }} className="py-1.5" style={{ borderBottomWidth: 1, borderColor: RULE }}>
          <Text className="font-hand text-[16px] text-paper-ink" numberOfLines={2}>{h.text}</Text>
          <Text className="font-mono text-[10px] text-paper-mute">{weekLabel(h.week)} · {h.where}</Text>
        </Pressable>
      ))}
      <View className="mt-3"><Btn label="Close" onPress={closeUi} /></View>
    </Sheet>
  );
}

/* ---- Notepad: free typing (plan your cooking, jot anything) + optional sketch ---- */
function NotepadModal() {
  const { data, ui, setUi, closeUi, newNote, saveNote, deleteNote } = useApp();
  const [editing, setEditing] = useState<number | null>(typeof ui.notepad === 'number' ? ui.notepad : null);
  const [sketch, setSketch] = useState(false);
  const [locked, setLocked] = useState(false);
  const note = data.notes.find((n) => n.id === editing);
  const fmt = (ms: number) => { const d = new Date(ms); return `${iso(d)} ${d.toTimeString().slice(0, 5)}`; };
  const del = (id: number) => ask('Delete note?', 'This cannot be undone.', 'Delete', true).then((ok) => { if (ok) { deleteNote(id); setEditing(null); } });

  return (
    <Modal animationType="slide" onRequestClose={() => (editing !== null ? setEditing(null) : closeUi())}>
      <FullPage>
        <View className="flex-row items-center justify-between px-3 pb-2" style={{ borderBottomWidth: 2.5, borderColor: INK }}>
          <Pressable onPress={() => (note ? setEditing(null) : closeUi())} hitSlop={8}><Text className="font-mono-b text-[13px] text-paper-ink">{note ? '‹ Notes' : '✕ Close'}</Text></Pressable>
          <Text className="font-hand text-[22px] text-paper-ink">{note ? 'note' : '📝 notepad'}</Text>
          {note ? <Pressable onPress={() => del(note.id)} hitSlop={8}><Text className="font-mono-b text-[13px] text-paper-ink">🗑</Text></Pressable>
            : <Pressable onPress={() => setEditing(newNote())} hitSlop={8}><Text className="font-mono-b text-[13px] text-paper-ink">+ New</Text></Pressable>}
        </View>

        {note ? (
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
            <ScrollLock.Provider value={setLocked}>
            <ScrollView keyboardShouldPersistTaps="handled" scrollEnabled={!locked} contentContainerStyle={{ padding: 14, paddingBottom: 60 }}>
              <TextInput value={note.title} onChangeText={(v) => saveNote(note.id, { title: v })} placeholder="Title (optional)" placeholderTextColor="#9CA3AF"
                className="font-hand text-[24px] text-paper-ink" style={{ padding: 0 }} />
              <Text className="font-mono text-[10px] text-paper-mute mb-2">{fmt(note.created)}</Text>
              <View style={{ minHeight: 420 }}>
                {Array.from({ length: 30 }, (_, i) => <View key={i} style={{ position: 'absolute', left: 0, right: 0, top: (i + 1) * 28 - 2, height: 1, backgroundColor: RULE }} />)}
                <TextInput multiline autoFocus={!note.body && !note.title} value={note.body} onChangeText={(v) => saveNote(note.id, { body: v })}
                  placeholder={'Type anything…\nplan the time, jot ideas, a shopping list'} placeholderTextColor="#9CA3AF"
                  className="font-hand text-[19px] text-paper-ink" style={{ lineHeight: 28, minHeight: 420, padding: 0, textAlignVertical: 'top' }} />
              </View>
              <Pressable onPress={() => setSketch((s) => !s)} className="self-start mt-3" style={{ borderWidth: 1.5, borderColor: INK }}>
                <Text className="font-mono-b text-[11px] text-paper-ink px-3 py-1.5">{sketch || note.ink.length ? '▾ sketch' : '✎ add a sketch'}</Text></Pressable>
              {(sketch || note.ink.length > 0) && <View className="mt-2"><InkPad strokes={note.ink} onChange={(s) => saveNote(note.id, { ink: s })} w={300} h={220} /></View>}
            </ScrollView>
            </ScrollLock.Provider>
          </KeyboardAvoidingView>
        ) : (
          <ScrollView contentContainerStyle={{ padding: 14 }}>
            {!data.notes.length && <Text className="font-hand text-[17px] text-paper-mute">No notes yet — tap "+ New" and just start typing.</Text>}
            {[...data.notes].sort((x, y) => y.updated - x.updated).map((n) => (
              <Pressable key={n.id} onPress={() => setEditing(n.id)} className="py-2.5" style={{ borderBottomWidth: 1, borderColor: RULE }}>
                <Text className="font-hand text-[19px] text-paper-ink" numberOfLines={1}>{n.title || n.body.split('\n')[0] || 'Untitled'}</Text>
                <Text className="font-hand text-[14px] text-paper-mute" numberOfLines={2}>{n.title ? n.body : n.body.split('\n').slice(1).join(' ')}</Text>
                <Text className="font-mono text-[9px] text-paper-mute mt-0.5">{fmt(n.updated)}{n.ink.length ? '  ✎' : ''}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </FullPage>
    </Modal>
  );
}

/* ---- The typing tab: a panel at the TOP of the screen so the keyboard never hides what you type ---- */
function TypingPanel({ req }: { req: NonNullable<ReturnType<typeof useTyping>> }) {
  const [text, setText] = useState(req.initial ?? ''), [extra, setExtra] = useState(req.extra?.initial ?? '');
  useEffect(() => { setText(req.initial ?? ''); setExtra(req.extra?.initial ?? ''); }, [req]);
  const submit = () => {
    if (!req.live && text.trim()) req.onSubmit?.(text.trim(), extra.trim() || undefined);
    closeTyping();
  };
  return (
    <Pressable onPress={submit} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', paddingTop: Platform.OS === 'ios' ? 54 : 28, paddingHorizontal: 12 }}>
      <Pressable onPress={() => {}} style={[handBox, { backgroundColor: PAPER, padding: 14, width: '100%', maxWidth: 560 }]}>
        <Text className="font-hand text-[22px] text-paper-ink mb-1">{req.title}</Text>
        <TextInput
          autoFocus multiline={!!req.multiline} value={text}
          onChangeText={(v: string) => { setText(v); if (req.live) req.onLive?.(v); }}
          placeholder={req.placeholder} placeholderTextColor="#9CA3AF"
          onSubmitEditing={req.multiline ? undefined : (req.extra ? undefined : submit)} blurOnSubmit={false} returnKeyType={req.multiline ? 'default' : 'done'}
          className="font-hand text-[20px] text-paper-ink"
          style={{ padding: 6, borderBottomWidth: req.multiline ? 0 : 2, borderWidth: req.multiline ? 1.5 : 0, borderColor: INK, borderBottomColor: INK, height: req.multiline ? 150 : undefined, textAlignVertical: 'top', lineHeight: 26 }} />
        {req.extra && (
          <TextInput value={extra} onChangeText={setExtra} placeholder={req.extra.placeholder} placeholderTextColor="#9CA3AF" onSubmitEditing={submit}
            className="font-mono text-[15px] text-paper-ink mt-3" style={{ padding: 6, borderBottomWidth: 2, borderColor: INK }} />
        )}
        {!!req.hint && <Text className="font-mono text-[10px] text-paper-mute mt-2">{req.hint}</Text>}
        <View className="flex-row mt-3" style={{ gap: 8 }}>
          <Btn dark label={req.submitLabel ?? 'Done'} onPress={submit} />
          {!req.live && <Btn label="Cancel" onPress={closeTyping} />}
        </View>
      </Pressable>
    </Pressable>
  );
}

/** Lives INSIDE every popup: browsers keep keyboard focus trapped in the open popup, so a separate popup could never be typed into. */
function TypingOverlay() {
  const req = useTyping();
  if (!req) return null;
  return <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, zIndex: 50 }}><TypingPanel req={req} /></View>;
}

/** Used only when no other popup is open. */
function TypingHost() {
  const req = useTyping();
  const { ui } = useApp();
  const anyOpen = !!(ui.sheet || ui.hand || ui.gym || ui.notes !== null || ui.settings || ui.cover || ui.review || ui.report || ui.timers || ui.calendar || ui.customize || ui.northstar || ui.addBlock || ui.search || ui.notepad !== null);
  if (!req || anyOpen) return null;
  return <Modal transparent animationType="fade" onRequestClose={closeTyping}><TypingPanel req={req} /></Modal>;
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={{ borderTopWidth: 2.5, borderColor: INK }} className="mt-5 pt-2">
      <Text className="font-hand text-[22px] text-paper-ink">{title}</Text>
      {!!hint && <Text className="font-mono text-[10px] text-paper-mute mb-2">{hint}</Text>}
      {children}
    </View>
  );
}

/** North Star — rename / add / reorder the steps and draw your path for the year. */
function NorthStarModal() {
  const { data, act, closeUi } = useApp();
  const { width } = useWindowDimensions();
  const pw = Math.min(width - 28, 560);
  const next = { queued: 'active', active: 'done', done: 'queued' } as const;
  const sym = { queued: '○', active: '◐', done: '●' } as const;
  const rename = (id: number, cur: string) => openTyping({ title: 'Step name', initial: cur, placeholder: 'e.g. Ship my first app', submitLabel: 'Save',
    onSubmit: (t) => { if (t.trim()) act.renameNorthStar(id, t.trim()); } });
  const add = () => openTyping({ title: 'New step', initial: '', placeholder: 'Where is your path going next?', submitLabel: 'Add',
    onSubmit: (t) => { if (t.trim()) act.addNorthStar(t.trim()); } });
  const [locked, setLocked] = useState(false);
  return (
    <Modal animationType="slide" onRequestClose={closeUi}>
      <FullPage>
        <View className="flex-row items-center justify-between px-3 pb-2" style={{ borderBottomWidth: 2.5, borderColor: INK }}>
          <Pressable onPress={closeUi} hitSlop={8}><Text className="font-mono-b text-[13px] text-paper-ink">✕ Close</Text></Pressable>
          <Text className="font-hand text-[22px] text-paper-ink">✦ north star</Text>
          <View style={{ width: 52 }} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" scrollEnabled={!locked} contentContainerStyle={{ padding: 14, paddingBottom: 80, alignItems: 'center' }}>
          <View style={{ width: pw }}>
            <Section title="My path" hint="Tap a name to rename it. Tap the circle to change its state (○ queued · ◐ active · ● done).">
              {data.northStar.map((n, i) => (
                <View key={n.id} style={{ borderWidth: 1.8, borderColor: INK, backgroundColor: PAPER, marginBottom: 6, padding: 8, gap: 8 }} className="rounded flex-row items-center">
                  <Pressable onPress={() => act.cycleNorthStar(n.id)} hitSlop={6}><Text className="text-[20px] text-paper-ink">{sym[n.status]}</Text></Pressable>
                  <Pressable onPress={() => rename(n.id, n.label)} style={{ flex: 1 }}><Text className="font-hand text-[18px] text-paper-ink">{n.label || '(untitled)'}</Text></Pressable>
                  <Pressable onPress={() => act.moveNorthStar(n.id, -1)} hitSlop={6}><Text className={`font-mono-b text-[15px] ${i === 0 ? 'text-paper-mute' : 'text-paper-ink'}`}>↑</Text></Pressable>
                  <Pressable onPress={() => act.moveNorthStar(n.id, 1)} hitSlop={6}><Text className={`font-mono-b text-[15px] ${i === data.northStar.length - 1 ? 'text-paper-mute' : 'text-paper-ink'}`}>↓</Text></Pressable>
                  <Pressable onPress={async () => { if (await ask('Remove this step?', `“${n.label}” will be removed from your path.`, 'Remove')) act.removeNorthStar(n.id); }} hitSlop={6}><Text className="font-mono-b text-[14px] text-paper-mute">✕</Text></Pressable>
                </View>
              ))}
              <View className="mt-1"><Btn label="＋ Add a step" onPress={add} /></View>
            </Section>
            <Section title="Draw my year" hint="Sketch your road for this year — milestones, a mountain, a map, anything. It also shows on your page.">
              <ScrollLock.Provider value={setLocked}>
                <InkPad strokes={data.northInk} onChange={act.setNorthInk} w={340} h={220} guide hint="draw your road for the year ✎" />
              </ScrollLock.Provider>
            </Section>
          </View>
        </ScrollView>
        <TypingOverlay />
      </FullPage>
    </Modal>
  );
}

function CustomizeModal() {
  const { data, settings, setSetting, closeUi, setUi, applyTemplate, saveTemplate, deleteTemplate, templateText, importTemplate,
    label, setLabel, resetLabels, resetLayout, setEditLayout, setWeekStart, setWeekDays } = useApp();

  const apply = async (t: Template) => {
    if (await ask(`Apply “${t.name}”?`, 'This changes the page layout and section names. Your tasks, notes and drawings are not touched.', 'Apply')) { applyTemplate(t); notify('Applied', `“${t.name}” is on your page now. Use ▦ Layout to tweak it.`); }
  };
  const share = async (t?: Template) => { await Clipboard.setStringAsync(templateText(t)); notify('Copied', 'Template text copied. Send it to a friend — they paste it into Customize → Import.'); };
  const importIt = async () => {
    const name = importTemplate(await Clipboard.getStringAsync());
    notify(name ? 'Imported' : 'Nothing imported', name ? `“${name}” was added to My templates.` : 'The clipboard does not hold an otask template.');
  };
  const rename = (key: string) => openTyping({ title: LABEL_NAME[key] ?? key, initial: label(key), placeholder: LABEL_DEF[key] || '(no title)', submitLabel: 'Save', onSubmit: (t) => setLabel(key, t) });
  const groups = Array.from(new Set(LABELS.map((l) => l.group)));
  const changeStart = async (n: 0 | 1) => {
    if (n === weekStartPref()) return;
    if (await ask('Change first day of the week?', 'Your days stay on their true dates; they are regrouped into the new weeks. Week-level things (routines, board tasks, doodles) follow the week their first day falls in.', 'Change')) setWeekStart(n);
  };

  return (
    <Modal animationType="slide" onRequestClose={closeUi}>
      <FullPage>
        <View className="flex-row items-center justify-between px-3 pb-2" style={{ borderBottomWidth: 2.5, borderColor: INK }}>
          <Pressable onPress={closeUi} hitSlop={8}><Text className="font-mono-b text-[13px] text-paper-ink">✕ Close</Text></Pressable>
          <Text className="font-hand text-[22px] text-paper-ink">🎛 customize</Text>
          <View style={{ width: 52 }} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 14, paddingBottom: 80 }}>
          <Section title="Templates" hint="One tap to switch the whole page. Your tasks and notes stay.">
            <View className="flex-row flex-wrap" style={{ gap: 8 }}>
              {BUILTIN_TEMPLATES.map((t) => (
                <Pressable key={t.id} onPress={() => apply(t)} style={[handBox, { padding: 8, width: '48%', backgroundColor: PAPER }]}>
                  <Text className="font-hand text-[18px] text-paper-ink">{t.name}</Text>
                  <Text className="font-mono text-[9.5px] text-paper-mute">{t.blurb}</Text>
                </Pressable>
              ))}
            </View>
            <Text className="font-hand text-[18px] text-paper-ink mt-3">My templates</Text>
            {!data.templates.length && <Text className="font-mono text-[10px] text-paper-mute">None yet — arrange the page, then save it below.</Text>}
            {data.templates.map((t) => (
              <View key={t.id} className="flex-row items-center py-1" style={{ gap: 6, borderBottomWidth: 1, borderColor: RULE }}>
                <Text className="font-hand text-[17px] text-paper-ink flex-1" numberOfLines={1}>{t.name}</Text>
                <Btn label="Apply" onPress={() => apply(t)} /><Btn label="Share" onPress={() => share(t)} />
                <Btn danger label="✕" onPress={async () => { if (await ask('Delete template?', t.name, 'Delete', true)) deleteTemplate(t.id); }} />
              </View>
            ))}
            <View className="flex-row flex-wrap mt-2" style={{ gap: 8 }}>
              <Btn dark label="💾 Save this page as a template" onPress={() => openTyping({ title: 'Template name', placeholder: 'e.g. Exam week', submitLabel: 'Save', onSubmit: (n) => saveTemplate(n) })} />
              <Btn label="📋 Copy current layout as text" onPress={() => share()} />
              <Btn label="📥 Import from clipboard" onPress={importIt} />
            </View>
          </Section>

          <Section title="Layout" hint="Hide, reorder and resize blocks right on the page.">
            <View className="flex-row flex-wrap" style={{ gap: 8 }}>
              <Btn dark label="▦ Edit layout on the page" onPress={() => { setEditLayout(true); closeUi(); }} />
              <Btn label="＋ Add a block…" onPress={() => { setEditLayout(true); setUi({ customize: false, addBlock: 'left' }); }} />
              <Btn danger label="↺ Reset layout & names" onPress={async () => { if (await ask('Reset layout?', 'Back to the original page with the original names. Your data is not touched.', 'Reset', true)) resetLayout(); }} />
            </View>
          </Section>

          <Section title="Names" hint="Tap any title to rename it. Defaults stay until you change them.">
            {groups.map((g) => (
              <View key={g} className="mb-2">
                <Text className="font-mono-b text-[10px] text-paper-mute mb-1">{g.toUpperCase()}</Text>
                {LABELS.filter((l) => l.group === g).map((l) => {
                  const custom = data.labels[l.key] !== undefined;
                  return (
                    <View key={l.key} className="flex-row items-center py-1" style={{ gap: 8, borderBottomWidth: 1, borderColor: SOFT }}>
                      <Pressable className="flex-1" onPress={() => rename(l.key)}>
                        <Text className="font-mono text-[9.5px] text-paper-mute">{LABEL_NAME[l.key]}</Text>
                        <Text className="font-hand text-[16px] text-paper-ink" numberOfLines={1}>{label(l.key) || '(no title)'}{custom ? '  ✎' : ''}</Text>
                      </Pressable>
                      {custom && <Pressable onPress={() => setLabel(l.key, null)} hitSlop={6}><Text className="font-mono-b text-[10px] text-paper-mute">reset</Text></Pressable>}
                      {!!label(l.key) && <Pressable onPress={() => setLabel(l.key, '')} hitSlop={6}><Text className="font-mono-b text-[10px] text-paper-mute">clear</Text></Pressable>}
                    </View>
                  );
                })}
              </View>
            ))}
            <Text className="font-mono text-[10px] text-paper-mute">Routine rows, custom blocks, the week name and the header text are renamed directly on the page.</Text>
            <View className="mt-2"><Btn label="↺ Reset all names" onPress={resetLabels} /></View>
          </Section>

          <Section title="Week shape">
            <Text className="font-mono-b text-[11px] text-paper-ink mb-1">Days shown</Text>
            <View className="flex-row mb-3" style={{ gap: 6 }}>
              <Chip label="7 days" on={settings.weekDays === 7} onPress={() => setWeekDays(7)} /><Chip label="5 days (Mon–Fri)" on={settings.weekDays === 5} onPress={() => setWeekDays(5)} />
            </View>
            <Text className="font-mono-b text-[11px] text-paper-ink mb-1">Week starts on</Text>
            <View className="flex-row" style={{ gap: 6 }}>
              <Chip label="Monday" on={settings.weekStart === 1} onPress={() => changeStart(1)} /><Chip label="Sunday" on={settings.weekStart === 0} onPress={() => changeStart(0)} />
            </View>
            <Text className="font-mono text-[10px] text-paper-mute mt-1">5-day view only hides Sat/Sun; their tasks are kept and come back with 7 days.</Text>
          </Section>

          <Section title="Look">
            <Text className="font-mono-b text-[11px] text-paper-ink mb-1">Ink colour</Text>
            <View className="flex-row flex-wrap mb-3" style={{ gap: 8 }}>
              {INK_CHOICES.map((c) => (
                <Pressable key={c.id} onPress={() => setSetting('ink', c.id)} style={{ alignItems: 'center' }}>
                  <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: c.id, borderWidth: settings.ink === c.id ? 4 : 1, borderColor: settings.ink === c.id ? '#9CA3AF' : PAPER }} />
                  <Text className="font-mono text-[9px] text-paper-mute">{c.name}</Text>
                </Pressable>
              ))}
            </View>
            <Text className="font-mono-b text-[11px] text-paper-ink mb-1">Text style</Text>
            <View className="flex-row flex-wrap mb-3" style={{ gap: 6 }}>
              {FONT_CHOICES.map((f) => <Chip key={f.id} label={`${f.name}`} on={settings.font === f.id} onPress={() => setSetting('font', f.id)} />)}
            </View>
            <Text className="font-mono-b text-[11px] text-paper-ink mb-1">Cyber mode colour</Text>
            <View className="flex-row flex-wrap" style={{ gap: 8 }}>
              {CYBER_THEMES.map((c) => (
                <Pressable key={c.id} onPress={() => setSetting('cyberTheme', c.id)} style={{ alignItems: 'center' }}>
                  <View style={{ width: 34, height: 34, borderRadius: 8, backgroundColor: '#070B14', borderWidth: settings.cyberTheme === c.id ? 3 : 1, borderColor: c.hex, alignItems: 'center', justifyContent: 'center' }}>
                    <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: c.hex }} /></View>
                  <Text className="font-mono text-[9px] text-paper-mute">{c.name}</Text>
                </Pressable>
              ))}
            </View>
            <Text className="font-mono text-[10px] text-paper-mute mt-2">Paper type (lined / dotted / grid) is in ⚙ Settings.</Text>
          </Section>
        </ScrollView>
      </FullPage>
    </Modal>
  );
}

/* ---- Pick a block to add to a column ---- */
function AddBlockModal() {
  const { ui, layoutAdd, setUi, closeUi, setEditLayout } = useApp();
  const col = ui.addBlock;
  if (!col) return null;
  const cols: { id: 'left' | 'center' | 'drawer'; name: string }[] = [{ id: 'left', name: 'Left column' }, { id: 'center', name: 'Center column' }, { id: 'drawer', name: 'Drawer' }];
  return (
    <Sheet onClose={closeUi}>
      <Text className="font-hand text-[22px] text-paper-ink mb-1">＋ Add a block</Text>
      <View className="flex-row mb-3" style={{ gap: 6 }}>
        {cols.map((c) => <Chip key={c.id} label={c.name} on={col === c.id} onPress={() => setUi({ addBlock: c.id })} />)}
      </View>
      {CUSTOM_TYPES.map((t) => (
        <Pressable key={t.type} onPress={() => { layoutAdd(col, t.type); setEditLayout(true); closeUi(); }} className="flex-row items-center py-2" style={{ gap: 10, borderBottomWidth: 1, borderColor: RULE }}>
          <Text className="font-mono-b text-[20px] text-paper-ink w-8 text-center">{t.icon}</Text>
          <View className="flex-1"><Text className="font-hand text-[18px] text-paper-ink">{t.name}</Text><Text className="font-mono text-[10px] text-paper-mute">{t.blurb}</Text></View>
        </Pressable>
      ))}
      <View className="mt-3"><Btn label="Cancel" onPress={closeUi} /></View>
    </Sheet>
  );
}

export function Modals() {
  const { ui } = useApp();
  return (<><TypingHost />{ui.sheet && <TaskSheet />}{ui.hand && <HandModal />}{ui.gym !== null && <GymEditor />}{ui.notes !== null && <NotesModal />}{ui.settings && <SettingsModal />}{ui.cover && <CoverModal />}{ui.review && <ReviewModal />}{ui.report && <ReportModal />}{ui.timers && <TimersModal />}{ui.calendar && <CalendarModal />}{ui.search && <SearchModal />}{ui.customize && <CustomizeModal />}{ui.northstar && <NorthStarModal />}{ui.addBlock && <AddBlockModal />}{ui.notepad !== null && <NotepadModal key={String(ui.notepad)} />}</>);
}
