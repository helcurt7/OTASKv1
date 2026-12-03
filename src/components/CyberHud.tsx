import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text, TextInput } from './primitives';
import { useApp, MAX_GYM, MAX_ROUTINES } from '../store';
import { useTimers } from '../timers';
import { CN, dayDates, dayStatus, weekLabel, eventWhen, visibleDays } from '../lib/dates';
import { CyberInput, StickFigure, InkThumb, CYAN } from './ui';
import { fmtMinutes, isDone } from '../lib/parse';
import { Loc, Task } from '../types';
import { CyberTab } from '../types';

const Card = ({ children, tone = 'plain' }: { children: React.ReactNode; tone?: 'plain' | 'cyan' | 'amber' }) => (
  <View className={`rounded-2xl p-3.5 bg-cyber-card ${tone === 'cyan' ? 'border border-cyber-cyan/45' : tone === 'amber' ? 'border border-cyber-amber/55' : 'border border-cyber-line2/80'}`} style={{ gap: 10 }}>
    {children}
  </View>
);
const Mono = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <Text className={`font-mono-b text-[10px] ${className}`}>{children}</Text>
);
const Check = ({ on }: { on: boolean }) => (
  <View className={`w-4 h-4 rounded-full border items-center justify-center ${on ? 'bg-cyber-emerald border-cyber-emerald' : 'border-cyber-faint'}`}>
    {on && <Text className="text-[10px] text-cyber-bg font-bold leading-[12px]">✓</Text>}
  </View>
);


function CyberRings({ loc, task }: { loc: Loc; task: Task }) {
  const { act } = useApp();
  return (
    <View className="flex-row flex-wrap" style={{ gap: 6 }}>
      {task.rings.map((r, i) => (
        <Pressable key={i} hitSlop={6} onPress={() => act.toggleRing(loc, task.id, i)}
          className={`w-[18px] h-[18px] rounded-full border ${r ? 'bg-cyber-emerald border-cyber-emerald' : 'border-cyber-faint bg-slate-900'}`} />
      ))}
    </View>
  );
}
/** Tap the title for the task sheet ([H], rings, handwriting, move). Tap a ring to fill it. */
function CyberTask({ loc, task, right }: { loc: Loc; task: Task; right?: React.ReactNode }) {
  const { setUi } = useApp();
  const done = isDone(task);
  return (
    <View className="p-2.5 rounded-xl bg-cyber-bg/80 border border-cyber-line" style={{ gap: 6 }}>
      <View className="flex-row items-center justify-between" style={{ gap: 8 }}>
        <Pressable className="flex-1" onPress={() => setUi({ sheet: { loc, id: task.id } })}>
          {task.ink?.length ? <InkThumb strokes={task.ink} srcW={280} srcH={84} w={140} h={42} color="#E2E8F0" />
            : <Text className={`font-cyber-b text-xs ${done ? 'line-through text-cyber-faint' : 'text-white'}`}>{task.text}{task.minutes ? `  ⏱ ${fmtMinutes(task.minutes)}` : ''}</Text>}
        </Pressable>
        {right}
      </View>
      <CyberRings loc={loc} task={task} />
    </View>
  );
}

/* ---------------------------- TAB 1 — BOUNTY BOARD ---------------------------- */
function BountyTab() {
  const { week, data, act, setUi, header, setHeader, scratch, setScratch, events, addEvent, toggleEvent, deleteEvent } = useApp();
  const active = week.bounties.filter((b) => !isDone(b)).length;
  return (
    <ScrollView contentContainerStyle={{ padding: 14, gap: 14 }}>
      <Card tone="cyan">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center" style={{ gap: 8 }}>
            <View className="px-2 py-0.5 rounded bg-cyber-cyan/15 border border-cyber-cyan/40"><Mono className="text-cyber-cyan">P1 → P2</Mono></View>
            <Text className="font-cyber text-xs text-slate-300">Tactical Execution HUD</Text>
          </View>
          <Mono className="text-cyber-emerald">SYNCED</Mono>
        </View>
        <View>
          <Text className="font-mono text-[9.5px] uppercase text-cyber-dim mb-1">Permanent header · motivation</Text>
          <TextInput multiline value={header.text} onChangeText={(v) => setHeader({ text: v })}
            className="bg-cyber-bg/80 border border-cyber-line2 rounded-xl px-2.5 py-1.5 font-mono text-[11px] text-cyber-text min-h-[44px]" style={{ textAlignVertical: 'top' }} />
        </View>
      </Card>

      <Card>
        <View className="flex-row items-center justify-between">
          <View>
            <Text className="font-mono text-[9.5px] uppercase text-cyber-cyan">Target Pool</Text>
            <Text className="font-cyber-b text-base text-white">{data.labels.board ?? 'Weekly Bounty Board'}</Text>
          </View>
          <View className="flex-row items-center" style={{ gap: 6 }}>
            <Pressable onPress={() => setUi({ notes: 'board' })} className="px-2 py-1 rounded-lg border border-cyber-cyan/50 bg-cyber-cyan/10"><Mono className="text-cyber-cyan">📝 Notes</Mono></Pressable>
            <View className="px-2 py-0.5 rounded-full bg-slate-800 border border-cyber-line2"><Mono className="text-slate-300">{active} active</Mono></View>
          </View>
        </View>
        <CyberInput placeholder="+ homework 2 45  (rings, minutes)" onAdd={(t) => act.addTasks('board', t)} cta="+ Add" />
        {week.bounties.map((b) => (
          <View key={b.id} style={{ gap: 6 }}>
            <CyberTask loc={{ k: 'board' }} task={b} right={
              <Pressable onPress={() => act.makeH({ k: 'board' }, b.id)} className="px-2 py-0.5 rounded border bg-cyber-amber/15 border-cyber-amber/50">
                <Mono className="text-cyber-amber">[H] 1/1</Mono></Pressable>} />
            <View className="flex-row items-center justify-between px-1">
              <Text className="font-mono text-[9px] uppercase text-cyber-faint">Send to day:</Text>
              <View className="flex-row" style={{ gap: 4 }}>
                {dayDates(week.key).map((d, i) => ({ d, i })).filter(({ i }) => visibleDays(week.key).includes(i)).map(({ d, i }) => (
                  <Pressable key={i} onPress={() => act.moveTask({ k: 'board' }, b.id, { k: 'day', i })}
                    className="w-[22px] h-[22px] rounded-md border items-center justify-center bg-slate-900 border-cyber-line2">
                    <Text className="font-mono-b text-[9.5px] text-cyber-dim">{d.getDate()}</Text></Pressable>
                ))}
              </View>
            </View>
          </View>
        ))}
        {!week.bounties.length && <Text className="font-cyber text-xs text-cyber-faint italic">Pool empty — tap Notes to add several at once.</Text>}
      </Card>

      {week.routines.map((r, b) => (
        <Card key={r.id}>
          <View className="flex-row items-center justify-between" style={{ gap: 8 }}>
            <View className="flex-1">
              <Text className="font-mono text-[9.5px] uppercase text-cyber-emerald">○ = one session this week</Text>
              <TextInput value={r.title} onChangeText={(v) => act.renameRoutine(b, v)} placeholder="routine name" placeholderTextColor="#64748B"
                className="font-cyber-b text-base text-white" style={{ padding: 0 }} />
            </View>
            <Mono className="text-cyber-dim">{r.exercises.length}/{MAX_GYM}</Mono>
            {week.routines.length > 1 && <Pressable onPress={() => act.removeRoutine(b)} hitSlop={8}><Mono className="text-cyber-faint">✕</Mono></Pressable>}
          </View>
          {r.exercises.map((ex, e) => (
            <View key={ex.id} className="flex-row items-center justify-between p-2.5 rounded-xl bg-cyber-bg/80 border border-cyber-line">
              <Pressable onPress={() => setUi({ gym: { b, id: ex.id } })} className="flex-row items-center flex-1" style={{ gap: 8 }}>
                {ex.ink.length ? <InkThumb strokes={ex.ink} srcW={240} srcH={240} w={34} h={34} color="#10B981" /> : <StickFigure icon={ex.icon} color="#10B981" />}
                <View className="flex-1"><Text className="font-cyber text-xs text-slate-200">{ex.label}</Text><Text className="font-mono-b text-[10px] text-cyber-dim">{ex.sets}×{ex.reps}</Text></View>
              </Pressable>
              <View className="flex-row" style={{ gap: 8 }}>
                {ex.dots.map((d, i) => (
                  <Pressable key={i} hitSlop={6} onPress={() => act.toggleGymDot(b, e, i)}
                    className={`w-[18px] h-[18px] rounded-full border ${d ? 'bg-cyber-emerald border-cyber-emerald' : 'bg-slate-900 border-slate-600'}`} />
                ))}
              </View>
            </View>
          ))}
          {r.exercises.length < MAX_GYM && (
            <Pressable onPress={() => setUi({ gym: { b, id: 'new' } })} className="p-2.5 rounded-xl border border-dashed border-cyber-emerald/50 items-center">
              <Mono className="text-cyber-emerald">+ Add activity ({r.exercises.length}/{MAX_GYM})</Mono></Pressable>
          )}
        </Card>
      ))}
      {week.routines.length < MAX_ROUTINES && (
        <Pressable onPress={act.addRoutine} className="p-2.5 rounded-xl border border-dashed border-cyber-line2 items-center">
          <Mono className="text-cyber-dim">+ Add another routine row ({week.routines.length}/{MAX_ROUTINES})</Mono></Pressable>
      )}

      <Card>
        <Text className="font-mono text-[9.5px] uppercase text-cyber-dim">Permanent notes</Text>
        <TextInput multiline value={scratch} onChangeText={setScratch} placeholder="Write anything…" placeholderTextColor="#475569"
          className="bg-cyber-bg/80 border border-cyber-line2 rounded-xl px-2.5 py-2 font-cyber text-xs text-slate-200 min-h-[80px]" style={{ textAlignVertical: 'top' }} />
      </Card>

      <Card>
        <Text className="font-mono text-[9.5px] uppercase text-cyber-dim">{data.labels.events ?? 'Upcoming Horizon'}</Text>
        {[...events].sort((x, y) => Number(x.done) - Number(y.done) || (x.date || '9999').localeCompare(y.date || '9999')).map((u) => (
          <View key={u.id} className="p-2.5 rounded-xl bg-cyber-bg/80 border border-cyber-line flex-row items-center justify-between" style={{ gap: 8 }}>
            <Pressable onPress={() => toggleEvent(u.id)} className="flex-1">
              <Text className={`font-cyber text-xs ${u.done ? 'line-through text-cyber-faint' : 'text-slate-200'}`}>{u.title}</Text>
              {!!u.date && <Text className="font-mono text-[10px] text-cyber-cyan">{eventWhen(u.date)}</Text>}
            </Pressable>
            <Pressable onPress={() => deleteEvent(u.id)} hitSlop={8}><Mono className="text-cyber-faint">✕</Mono></Pressable>
          </View>
        ))}
        <CyberInput placeholder="+ event (ctf finals 12-25)" onAdd={addEvent} />
      </Card>
    </ScrollView>
  );
}

/* ------------------------------ TAB 2 — DONE LOG ------------------------------ */
function DoneLogTab() {
  const { week, day, dayIdx, selectDay, act, setUi } = useApp();
  const tm = useTimers();
  const [hl, setHl] = useState<'cyan' | 'coral'>('cyan');
  const status = dayStatus(week.key, dayIdx);
  const date = dayDates(week.key)[dayIdx];
  const tag = `${date.getDate()} ${CN[dayIdx]}`;
  const clock = `${String(Math.floor(tm.heavySec / 60)).padStart(2, '0')}:${String(tm.heavySec % 60).padStart(2, '0')}`;
  const coral = hl === 'coral';
  const hDone = !!day.h && isDone(day.h);

  return (
    <ScrollView contentContainerStyle={{ padding: 14, gap: 14 }} keyboardShouldPersistTaps="handled">
      <View className="flex-row" style={{ gap: 4 }}>
        {dayDates(week.key).map((d, i) => ({ d, i })).filter(({ i }) => visibleDays(week.key).includes(i)).map(({ d, i }) => {
          const sel = i === dayIdx; const today = dayStatus(week.key, i) === 'today'; const wd = week.days[i];
          return (
            <Pressable key={i} onPress={() => selectDay(i)}
              className={`flex-1 py-2 rounded-xl border items-center ${sel ? 'bg-cyber-cyan/15 border-cyber-cyan' : 'bg-cyber-card/80 border-cyber-line'}`}>
              <Text className={`font-mono-b text-[11px] ${today ? 'text-cyber-cyan' : sel ? 'text-white' : 'text-cyber-dim'}`}>{d.getDate()}</Text>
              <Text className={`font-cyber text-[10px] ${sel ? 'text-white' : 'text-cyber-dim'}`}>{CN[i]}</Text>
              <View className={`mt-1 w-1.5 h-1.5 rounded-full ${wd.h && isDone(wd.h) ? 'bg-cyber-emerald' : wd.h ? 'bg-cyber-amber' : 'bg-slate-700'}`} />
            </Pressable>
          );
        })}
      </View>

      {/* Section 1 */}
      <Card tone="amber">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center" style={{ gap: 6 }}>
            <View className="px-2 py-0.5 rounded bg-cyber-amber/20 border border-cyber-amber/50"><Mono className="text-cyber-amber">(H) {tm.heavyMin}m · 1/1 CAP</Mono></View>
            <Text className="font-mono text-[10px] text-cyber-dim">{tag}</Text>
          </View>
        </View>
        <View className="flex-row items-center justify-between">
          <Text className="font-mono-b text-xl text-cyber-amber">{clock}</Text>
          <View className="flex-row" style={{ gap: 4 }}>
            {[45, 60].map((m) => (
              <Pressable key={m} onPress={() => tm.setHeavyMin(m as 45 | 60)} className={`px-2 py-1 rounded ${tm.heavyMin === m ? 'bg-cyber-amber' : 'bg-slate-800'}`}>
                <Mono className={tm.heavyMin === m ? 'text-cyber-bg' : 'text-slate-300'}>{m}m</Mono>
              </Pressable>
            ))}
            <Pressable onPress={tm.toggleHeavy} className="px-3 py-1 rounded bg-cyber-cyan"><Mono className="text-cyber-bg">{tm.heavyRunning ? 'Pause' : 'Start'}</Mono></Pressable>
          </View>
        </View>
        <TextInput value={day.h?.text ?? ''} onChangeText={act.setHText} placeholder="Assign 1/1 Main Heavy Task..." placeholderTextColor="#64748B"
          className="bg-cyber-bg/90 border border-cyber-amber/40 rounded-xl px-3 py-2 text-sm font-cyber-b text-white" />
        {day.h && <CyberRings loc={{ k: 'h', i: dayIdx }} task={day.h} />}
        <View className="flex-row items-center justify-between">
          <Text className="font-mono text-[9.5px] uppercase text-cyber-dim">Closed-Book Arena Scratchpad</Text>
          <View className="flex-row" style={{ gap: 4 }}>
            <Pressable onPress={() => setHl('cyan')} className={`px-2 py-0.5 rounded border ${!coral ? 'bg-cyber-cyan/20 border-cyber-cyan/50' : 'bg-slate-800 border-cyber-line2'}`}>
              <Mono className={!coral ? 'text-cyber-cyan' : 'text-cyber-dim'}>Recall Cyan</Mono></Pressable>
            <Pressable onPress={() => setHl('coral')} className={`px-2 py-0.5 rounded border ${coral ? 'bg-cyber-coral/20 border-cyber-coral/50' : 'bg-slate-800 border-cyber-line2'}`}>
              <Mono className={coral ? 'text-cyber-coral' : 'text-cyber-dim'}>Gap-Patch Coral</Mono></Pressable>
          </View>
        </View>
        <TextInput multiline value={day.hNotes} onChangeText={act.setHNotes} placeholder="Reconstruct system logic & edge cases from memory..." placeholderTextColor="#475569"
          className={`bg-cyber-bg/90 border rounded-xl p-2.5 font-mono text-xs min-h-[84px] ${coral ? 'border-cyber-coral/50 text-cyber-coral' : 'border-cyber-cyan/40 text-cyber-cyan'}`} style={{ textAlignVertical: 'top' }} />
        <Pressable onPress={act.toggleHDone} className={`py-2.5 rounded-xl items-center ${hDone ? 'bg-cyber-emerald' : 'bg-cyber-amber'}`}>
          <Text className="font-mono-b text-xs text-cyber-bg">{hDone ? '[H] Kill Banked ●' : 'Bank [H] Kill ●'}</Text>
        </Pressable>
      </Card>

      {/* Section 2 */}
      <Card>
        <View className="flex-row items-center justify-between">
          <Text className="font-mono-b text-xs text-white">当天 · On-the-Spot Row</Text>
          <Mono className={status === 'future' ? 'text-cyber-amber' : 'text-cyber-cyan'}>{status === 'future' ? 'SHIELD LOCKED' : status === 'today' ? 'TODAY · UNLOCKED' : 'PAST LOG'}</Mono>
        </View>
        {status === 'future' ? (
          <View className="p-3 rounded-xl bg-cyber-bg/90 border border-cyber-amber/40 items-center" style={{ gap: 4 }}>
            <Text className="font-mono-b text-[11px] text-cyber-amber">🛡️ LOCKED · ZERO PRE-PLANNING</Text>
            <Text className="font-cyber text-[11px] text-cyber-dim text-center">Future 当天 slots unlock automatically when the day arrives.</Text>
          </View>
        ) : (<>
          {day.onTheSpot.length ? day.onTheSpot.map((s) => (
            <Pressable key={s.id} onPress={() => act.toggleSpot(s.id)} className="p-2 rounded-xl bg-cyber-bg/80 border border-cyber-line flex-row items-center justify-between">
              <Text className={`font-cyber text-xs ${s.done ? 'line-through text-cyber-faint' : 'text-slate-200'}`}>{s.text}</Text><Check on={s.done} />
            </Pressable>
          )) : <Text className="font-cyber text-xs text-cyber-faint italic">No on-the-spot items yet.</Text>}
          <CyberInput placeholder="+ Add on-the-spot action..." onAdd={act.addSpot} />
        </>)}
      </Card>

      {/* Section 3 */}
      <Card>
        <Text className="font-mono text-[10px] uppercase text-cyber-dim">Normal Day Queue</Text>
        {day.normalTasks.length ? day.normalTasks.map((t) => (
          <CyberTask key={t.id} loc={{ k: 'day', i: dayIdx }} task={t} />
        )) : <Text className="font-cyber text-xs text-cyber-faint italic">Queue clear.</Text>}
        <CyberInput placeholder="+ Add task (homework 2 45)..." onAdd={(t) => act.addTasks(dayIdx, t)} />

        <View className="border-t border-cyber-line pt-2.5" style={{ gap: 8 }}>
          <View className="flex-row items-center justify-between">
            <Text className="font-mono text-[10px] uppercase text-cyber-emerald">Retroactive Done Log</Text>
            <Mono className="text-cyber-emerald">{day.doneLog.length} kills</Mono>
          </View>
          {day.doneLog.map((k) => (
            <View key={k.id} className="px-2.5 py-1.5 rounded-xl bg-cyber-emerald/10 border border-cyber-emerald/30 flex-row items-center justify-between">
              <Text className="font-cyber text-xs text-slate-100 flex-1"><Text className="font-mono-b text-[10px] text-cyber-emerald">{k.time}  </Text>{k.text}</Text>
              <Mono className="text-cyber-emerald">●</Mono>
            </View>
          ))}
          <CyberInput placeholder="+ Log completed kill..." onAdd={act.addKill} accent="#10B981" cta="Log" />
        </View>
      </Card>
    </ScrollView>
  );
}

/* ----------------------------- TAB 3 — NORTH STAR ----------------------------- */
function NorthStarTab() {
  const { week, data, act, setUi } = useApp();
  const banked = week.days.filter((d) => d.h && isDone(d.h)).length;
  const all = [...week.bounties, ...week.days.flatMap((d) => d.normalTasks)];
  const cleared = all.filter(isDone).length;
  const stat = (v: string, label: string, color: string) => (
    <View className="flex-1 rounded-2xl p-3 items-center bg-cyber-card border border-cyber-line2/80">
      <Text className="font-mono-b text-xl" style={{ color }}>{v}</Text>
      <Text className="font-mono text-[9px] uppercase text-cyber-dim mt-1 text-center">{label}</Text>
    </View>
  );
  return (
    <ScrollView contentContainerStyle={{ padding: 14, gap: 16 }}>
      {/* Zero-guilt telemetry: counts only, never streaks or overdue shame */}
      <View className="flex-row" style={{ gap: 8 }}>
        {stat(String(banked), '[H] Sets\nBanked', '#F59E0B')}
        {stat(`${cleared} / ${all.length}`, 'Bounties\nCleared', '#10B981')}
        {stat(weekLabel(week.key), 'Active\nWeek', CYAN)}
      </View>
      <Card tone="cyan">
        <View className="flex-row items-center justify-between">
          <View>
            <Text className="font-mono text-[9.5px] uppercase text-cyber-cyan">Novelty → Depth Trajectory</Text>
            <Text className="font-cyber-b text-base text-white">North Star Node Chain</Text>
          </View>
          <Pressable onPress={() => setUi({ northstar: true })} className="px-2.5 py-1 rounded-lg border border-cyber-cyan/50 bg-cyber-card"><Text className="font-mono-b text-[10px] text-cyber-cyan">✎ EDIT</Text></Pressable>
        </View>
        <Text className="font-mono text-[10px] text-cyber-dim mt-1">Tap a step to cycle its state</Text>
        <View className="items-center py-2">
          {data.northStar.map((n, i) => {
            const done = n.status === 'done', act_ = n.status === 'active';
            return (
              <React.Fragment key={n.id}>
                <Pressable onPress={() => act.cycleNorthStar(n.id)}
                  className={`w-full max-w-[270px] px-4 py-3 rounded-2xl border flex-row items-center justify-between ${done ? 'border-cyber-emerald/60 bg-cyber-emerald/10' : act_ ? 'border-cyber-cyan bg-cyber-cyan/15' : 'border-cyber-line2 bg-cyber-bg/80'}`}
                  style={act_ ? { shadowColor: CYAN, shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 0 } } : undefined}>
                  <Text className={`font-cyber-b text-sm ${done ? 'text-cyber-emerald' : act_ ? 'text-white' : 'text-cyber-dim'}`}>{n.label}</Text>
                  <Text className={`font-mono-b text-[10px] ${done ? 'text-cyber-emerald' : act_ ? 'text-cyber-cyan' : 'text-cyber-dim'}`}>{done ? 'DONE ●' : act_ ? 'ACTIVE ◐' : 'QUEUED ○'}</Text>
                </Pressable>
                {i < data.northStar.length - 1 && <Text className="font-mono text-sm text-cyber-cyan my-1">↓</Text>}
              </React.Fragment>
            );
          })}
        </View>
        {data.northInk.length > 0 && (
          <Pressable onPress={() => setUi({ northstar: true })} className="items-center pt-2 border-t border-cyber-line2">
            <InkThumb strokes={data.northInk} srcW={340} srcH={220} w={260} h={168} color={CYAN} />
          </Pressable>)}
      </Card>
    </ScrollView>
  );
}

/* -------------------------- SHELL + BOTTOM NAV BAR -------------------------- */
const TABS: { id: CyberTab; icon: string; label: string }[] = [
  { id: 'bounties', icon: '◈', label: 'Bounty Board' },
  { id: 'donelog', icon: '▦', label: 'Done Log' },
  { id: 'northstar', icon: '✦', label: 'North Star' },
];

export function CyberHud() {
  const { cyberTab, setCyberTab } = useApp();
  return (
    <View className="flex-1 bg-cyber-bg">
      <View className="flex-1">
        {cyberTab === 'bounties' && <BountyTab />}
        {cyberTab === 'donelog' && <DoneLogTab />}
        {cyberTab === 'northstar' && <NorthStarTab />}
      </View>
      <View className="flex-row px-3 py-2 bg-cyber-nav border-t border-cyber-line" style={{ gap: 8 }}>
        {TABS.map((t) => {
          const on = cyberTab === t.id;
          return (
            <Pressable key={t.id} onPress={() => setCyberTab(t.id)}
              className={`flex-1 py-1.5 rounded-xl border items-center ${on ? 'bg-cyber-cyan/15 border-cyber-cyan/50' : 'border-transparent'}`}>
              <Text className={`font-mono text-xs ${on ? 'text-cyber-cyan' : 'text-cyber-dim'}`}>{t.icon}</Text>
              <Text className={`font-cyber-b text-[11px] mt-1 ${on ? 'text-cyber-cyan' : 'text-cyber-dim'}`}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
