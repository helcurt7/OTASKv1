<div align="center">

# otask

### A calm, paper-style planner that works offline.
**No overdue badges. No red streaks. One thing that matters per day.**

<img src="docs/screenshots/01-paper-desktop.jpg" alt="otask paper page on desktop" width="760">

</div>

otask is a non-pressured, initiative-based task manager for phone and desktop. You plan on a notebook page — ink rings you fill in, a weekly board you drag from, doodles, stamps, sticky notes — and nothing ever nags you. Everything stays on your device.

> **Status:** the web version has an automated browser test pass (Chromium, desktop and phone-sized screens) covering every feature below; the Android app runs in Expo Go. iOS native builds are untested. See [Known limitations](#known-limitations).

---

## Contents

1. [Why otask?](#why-otask)
2. [Get the app](#get-the-app) — open a link, install the APK, or run from source
3. [A tour of every feature](#a-tour-of-every-feature) (with pictures)
4. [The science behind the design](#the-science-behind-the-design)
5. [How it's built](#how-its-built)
6. [Develop, build & publish](#develop-build--publish)
7. [Known limitations](#known-limitations)
8. [References](#references) · [Credits & license](#credits--license)

---

## Why otask?

Most task apps are built on pressure: red "overdue" badges, streak counters that punish a missed day, notifications that interrupt you. otask is built on the opposite idea — **initiative over obligation**.

- **Zero guilt.** Past days are readable, never red. There are no streaks to lose and no overdue warnings anywhere.
- **One heavy thing a day.** Each day has a single `[H]` heavy task (a 45- or 60-minute focused block) — everything else is optional.
- **Decide on the day.** Future days keep their *on-the-spot* row locked, and planning ahead gets a gentle "not recommended" note (which you can turn off — and you can still plan).
- **Quiet by default.** Reminders are off until *you* set one. Nothing leaves your device.
- **Paper, not dashboards.** Rings you fill in black, a pen that works, doodles, stamps and sticky notes.
- **Yours to rearrange.** Every block can be hidden, moved, resized and renamed; templates switch the whole page in one tap.

---

## Get the app

Pick the easiest option for you. All of them run **offline** once installed/loaded.

| # | How | Best for | Effort |
|---|-----|----------|--------|
| **1** | [Open the web app and "install" it](#option-1--open-the-web-app-easiest) | Phone **and** desktop, no store, no download | ⭐ |
| **2** | [Download the Android APK](#option-2--android-apk) | Android phones, a normal app icon | ⭐⭐ |
| **3** | [Run from source with Expo Go](#option-3--run-from-source-expo-go) | Developers, testing on a phone | ⭐⭐⭐ |
| **4** | [Desktop (Windows/Mac/Linux)](#option-4--desktop) | A window on your computer | ⭐ |

### Option 1 — Open the web app (easiest)

Open the link published by this repository's GitHub Pages:

**`https://helcurt7.github.io/OTASKv1/`**

Then add it to your home screen so it behaves like an app:

| Device | Steps |
|--------|-------|
| **Android (Chrome)** | ⋮ menu → **Install app** (or **Add to Home screen**) |
| **iPhone / iPad (Safari)** | Share button → **Add to Home Screen** |
| **Desktop (Chrome / Edge)** | Click the install icon ⊕ in the address bar |

After the first load the app is cached by a service worker and **opens with no internet**. Your data lives in that browser's own storage on that device.

### Option 2 — Android APK

1. Open the repository's **[Releases](../../releases)** page and download **`otask.apk`**.
2. Open the file on your phone. Android will ask you to allow **"Install unknown apps"** for your browser/file manager — allow it, then tap **Install**.
3. If Play Protect warns that the app is unrecognised, choose **Install anyway** (it is signed with the standard debug key, not a Play Store key).

> The APK is built by a GitHub Action (see [Build the APK](#build-the-apk)). No Expo account is needed.

### Option 3 — Run from source (Expo Go)

You need [Node.js 20+](https://nodejs.org) and the free **Expo Go** app on your phone (Play Store / App Store).

```bash
git clone https://github.com/helcurt7/OTASKv1.git
cd OTASKv1
npm install
npx expo start
```

Scan the QR code with Expo Go (Android: inside Expo Go; iPhone: the Camera app). Phone and computer must be on the same Wi-Fi — or use `npx expo start --tunnel`.

> **Windows PowerShell says "running scripts is disabled"?** Run once:
> `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`
> or use `npm.cmd` / `npx.cmd` instead of `npm` / `npx`.

### Option 4 — Desktop

```bash
npm install
npm run build:web      # builds ./dist
npm run serve:web      # http://localhost:8081
```

On Windows you can simply double-click **`start-desktop.bat`**. In Chrome/Edge use the install icon in the address bar to get its own window.

**First run:** the page opens with a little sample data so you can look around. A prompt offers **Start fresh** (also in ⚙ Settings → *Remove all my data*).

### Moving data between devices

Each install keeps its own data (no account, no cloud). To move it: **⚙ Settings → 💾 Save backup file** on one device, **📂 Restore from file** on the other. Restoring *replaces* the data on that device.

---

## A tour of every feature

### 1. The paper page

A notebook page with two scrollable columns. On a phone it fits the screen; pinch/two-finger drag to zoom and pan (Ctrl + wheel and ＋/－ buttons on desktop).

<p align="center">
  <img src="docs/screenshots/02-paper-phone.jpg" alt="Paper page on a phone" width="270">
</p>

### 2. Weekly bounty board — type many tasks at once

Tap **📝 notes** and type **one task per line**. Trailing numbers set rings and time:

| You type | You get |
|----------|---------|
| `homework 2` | 2 rings |
| `homework 2 45` | 2 rings, 45 minutes |
| `homework 3h 45minute` | 1 ring, 3 h 45 min |
| `read paper 3 2h 15 min` | 3 rings, 2 h 15 min |

The board is an *unscheduled pool* — nothing is pre-planned to a date.

### 3. Day columns, drag & drop, and the `[H]` heavy task

Drag a task from the board into a day column (drag it back to un-schedule). **Tap a task** to open its sheet: make it the day's single `[H]`, add/remove rings, ✎ handwrite it with the pen, move it to another day, or delete it.

<p align="center">
  <img src="docs/screenshots/05-board-days.jpg" alt="Board, rings, day columns, doodles" width="620">
</p>

### 4. Rings — completion you can feel

Every task has **N rings**. Tap a ring to fill it black; all filled = done (it is also written to the day's done log, and gets a hand-drawn cross-out). Drag the big ring token (top of the center column) onto any task for **+1 ring**.

### 5. Pen, highlighter, stamps and sticky notes

<img src="docs/screenshots/07-toolbar.jpg" alt="Toolbar" width="100%">

| Tool | What it does |
|------|--------------|
| **Type** | Normal mode — tap, type, drag tasks |
| **✋ Move** | Pan the page with one finger |
| **✎ Pen** | Doodle on the whole page — 4 colours + highlighter |
| **Eraser** | Drag across a line and the *whole* line goes |
| **⭐ Stamp** | ⭐ ❗ ✔ ❓ ❤ ✨ |
| **🗒 Note** | Pin a sticky note (drag it by its top strip) |

One finger draws; **a second finger hands over to pan/zoom** (the half-drawn stroke is discarded, never smeared).

### 6. Weekly routines — circles are *sessions*, not streaks

Up to **2 rows** of routines (name them anything), each with up to **3 activities**: a name, a **drawing** (draw the stick-man motion!), `sets × reps` (e.g. 3×15) and **one circle per time you do it this week** (Warm Up twice a week → 2 circles). New weeks copy last week's routines with empty circles.

<p align="center">
  <img src="docs/screenshots/06-routines-notes.jpg" alt="Routines, permanent notes, upcoming events" width="300">
</p>

### 7. Permanent header, permanent notes, upcoming events

These are the **same on every week** and never reset:

- **Header** — type your motivation or doodle on it (✎ in its corner).
- **Notes block** — blank space; **double-tap** to write anything.
- **Upcoming** — events with an optional date (`ctf finals 12-25`, `hackathon 2027-03-08`). It shows a neutral countdown ("Dec 25 · in 23d") — never "overdue".

### 8. The drawer — today's heavy task, on-the-spot, log, evening

Open it from **☰ (H) · 当天 · log**.

<p align="center">
  <img src="docs/screenshots/03-drawer-phone.jpg" alt="Drawer" width="270">
</p>

- **Heavy task** with a 45/60-min timer, rings, and a **closed-book recall pad** (typed + ink) — try to reconstruct what you learned *before* looking at your notes.
- **当天 (on the spot)** — today's improvised tasks. **Locked on future days** ("Locked until day arrives"), readable on past days.
- **Done log** — a timestamped list of what you finished (you can also add a line).
- **Evening** — one line for *what went well*, a mood emoji and an energy doodle. No scores.

### 9. The typing tab (phone)

On phones the keyboard used to cover low fields. Now permanent notes, events, routine names, sticky notes and quick-add boxes open a **panel at the top of the screen** so you always see what you type.

<p align="center">
  <img src="docs/screenshots/04-typing-phone.jpg" alt="Typing tab" width="270">
</p>

### 10. Timers — a session plus blocks, all running together

One **whole-session timer** (e.g. 1 h 30 min) keeps ticking while any number of **blocks** (5 · 10 · 12 · 15 · 20 · 25 · 30 · 35 · 40 · 45 min — editable, or custom) run inside it. Timers are end-time based, so they stay right when you switch apps; each one rings (notification + buzz/beep) and logs itself to today's done log. The top bar shows how many are running.

<p align="center">
  <img src="docs/screenshots/08-timers.jpg" alt="Timers" width="520">
</p>

### 11. Calendar

A month grid: **● done · ○ planned · ◆ event**, mood emoji and tasks done/total. Tap a day for its `[H]`, tasks with rings, done log, on-the-spot items, reflection and energy doodle; add an event on that date; or open the day in the planner.

<p align="center">
  <img src="docs/screenshots/09-calendar.jpg" alt="Calendar" width="520">
</p>

### 12. Notepad

A free, ruled notepad independent of weeks and days — plan your cooking, jot ideas, add a sketch. Autosaves and is searchable.

<p align="center">
  <img src="docs/screenshots/10-notepad.jpg" alt="Notepad" width="520">
</p>

### 13. Reviews, reports and export

- **📊 Weekly review** — what you did this week (no scores, no red).
- **📈 Month & year report** — totals per month/year; **Export PDF** and **Export CSV**.
- **🔍 Search** across every week, notes and logs.

### 14. Customize everything (🎛)

<p align="center">
  <img src="docs/screenshots/12-customize.jpg" alt="Customize" width="440">
  <img src="docs/screenshots/13-edit-layout.jpg" alt="Edit layout" width="440">
</p>

| Feature | Details |
|---------|---------|
| **Edit layout** (▦ Layout) | Every part of the page is a block: ▲▼ move · **S M L** size · hide/show · ✎ rename · 🗑 delete. Works in both columns and the drawer. |
| **Templates** | Classic · Student · Developer/CTF · Fitness · Cooking · Minimal — one tap. Save **your own**, **copy as text** to share, **import** from the clipboard. |
| **Rename everything** | Every title is renamable; defaults stay ("weekly bounty board", "upcoming"…) until you change them. |
| **Week shape** | 5 or 7 days · week starts Monday or Sunday (your days are regrouped onto their true dates). |
| **Look** | Ink colour · text style (handwriting / clean / mono) · Cyber colour · paper type (lined / dotted / grid / plain) · cream tint. |
| **Your own blocks** | Habit grid · counter · checklist · quote · countdown · sketch pad. |

### 15. Cyber mode

A dark, mobile-first HUD of the same data — **Bounty Board · Done Log · North Star** tabs, a 15-minute **NSDR** timer in the top bar, and a closed-book arena with *Recall* vs *Gap-patch* highlighting. It follows your names and colour theme.

<p align="center">
  <img src="docs/screenshots/14-cyber-phone.jpg" alt="Cyber bounty board" width="270">
  <img src="docs/screenshots/15-cyber-donelog.jpg" alt="Cyber done log" width="270">
</p>

### 16. Privacy, backup and gentle notifications

- **Offline-first, private:** no account, no analytics, no network calls. Data is saved on the device (SQLite on phones, `localStorage` in browsers).
- **Backup:** save a JSON file (share sheet → Files / Drive / iCloud), copy to the clipboard, and a **weekly backup nudge** (switch-off-able).
- **Reminders** are *off* until you set one on a task. The **pre-planning note** appears when you put work on a future day; it never blocks you and can be turned off in ⚙ Settings.

---
## The science behind the design

> **Read this first.** otask is a *design inspired by* research on attention, memory, motivation and rest. It has **not** been clinically tested, it does **not** claim to improve your health or grades, and it is not medical advice. Where the evidence is thin or contested we say so. Numbers in square brackets (e.g. [R1]) point to the [References](#references).

Evidence key: 🟢 well replicated · 🟡 supported but narrower or mixed · 🟠 early / popular-science level.

### The short version

| Design decision in otask | Idea behind it | Evidence |
|--------------------------|----------------|----------|
| No overdue badges, no streak penalties, circles are *per week* | Self-forgiveness and low-shame framing predict *less* later procrastination; one missed day doesn't derail habit formation | 🟡 [R1] [R2] |
| One `[H]` heavy task per day | Attention "residue" when switching tasks; focused work is a limited daily resource | 🟡 [R3] [R4] [R5] |
| 45/60-min blocks, whole-session timer, brief breaks | Work in bouts, rest between; brief breaks can protect sustained attention | 🟡 [R6] [R7] · 🟠 [H1] |
| Closed-book recall pad ("recall first, then patch the gaps") | Retrieval practice beats re-reading | 🟢 [R8] [R9] |
| 15-minute NSDR timer, quiet rest, evening section | Rest after learning helps consolidation; yoga-nidra-style practice | 🟡 [R10] [R11] · 🟠 [R12] [H2] |
| Rings, done log, calendar | Monitoring progress improves goal attainment; small visible wins sustain effort | 🟢 [R13] · 🟡 [R14] |
| Locked future *on-the-spot* row, gentle pre-planning note | Planning fallacy — we under-estimate time; but *specific* if-then plans help | 🟢 [R15] · 🟢 [R16] |
| Reminders off by default | Even ignored notifications cost attention | 🟡 [R17] |
| Pen, doodles, handwriting | Enjoyable, flexible, spatial thinking — **not** a learning-boost claim | 🟡 [R18] [R19] |
| Mood emoji, "what went well" line | Naming feelings and noting positives | 🟡 [R20] [R21] |
| North Star chain & permanent header | Specific, meaningful goals guide effort | 🟢 [R22] |

### 1. No guilt loops

- **What the research says.** In a study of students before two exams, those who *forgave themselves* for procrastinating on the first exam procrastinated less on the second, an effect carried by lower negative affect [R1]. In a 12-week real-world study of habit formation, *missing a single opportunity did not materially affect the habit-formation process* [R2]; time to reach a stable habit ranged from 18 to 254 days. Meta-analytic work also finds that tangible, expected rewards can *undermine* intrinsic motivation [R23].
- **In otask.** No overdue state exists in the data model. Routine circles count sessions *per week*, not consecutive days. The only "rewards" are quiet ones — a ring filled in black.
- **Caveats.** The self-forgiveness result is correlational and from one student sample; habit-formation research is limited to simple daily behaviours.

### 2. One heavy thing per day

- **What the research says.** When people switch away from an unfinished task, part of their attention stays on it — "attention residue" — and performance on the next task suffers [R3]. Heavy media-multitaskers did worse on filtering distraction and on task switching (direction of cause unknown) [R4]. Studies of expert performers describe a limited amount of daily *deliberate practice* [R5].
- **In otask.** A hard cap of **one** `[H]` per day with a single closed-book recall pad and a 45/60-minute timer; everything else is "normal" tasks.
- **Caveats.** "One" is a design choice, not a number from a study. The research supports *protecting* a focused block, not a precise count.

### 3. Work in bouts, rest between

- **What the research says.** Kleitman proposed a ~90–110-minute basic rest-activity cycle that might also operate during waking [R6]; evidence for a stable *waking* ultradian cycle in cognition is mixed. In a lab vigilance task, briefly switching away and back prevented the usual decline in performance — "deactivating and reactivating" the goal [R7].
- **Huberman Lab.** The *Focus Toolkit* episode (#88) and the site's *Ultradian Cycles and Deep Work* page present ~90-minute work bouts as a practical protocol [H1][H3]. otask borrows the *structure* (a focused block, then deliberate rest) but uses shorter, user-editable blocks (45/60-minute `[H]`, 5–45-minute presets) and a free-length **session** timer, because most people can't reserve 90 uninterrupted minutes every day.
- **Caveats.** The break study used a repetitive computer task; it doesn't prove that any particular block length is optimal.

### 4. Recall first, then patch the gaps

- **What the research says.** Retrieving information from memory produces better long-term retention than re-studying it — especially after a delay [R8] — and beat elaborative concept-mapping on a week-later test, including for inference questions [R9]. It is one of the best-replicated findings in learning science.
- **In otask.** The `[H]` closed-book pad ("reconstruct from zero notes") and Cyber mode's **Recall (cyan) vs Gap-patch (coral)** highlighting: write what you can recall first, *then* mark and fix the gaps.
- **Huberman Lab.** *Optimize Your Learning & Creativity With Science-Based Tools* discusses focused learning bouts and rest [H4].

### 5. Deliberate rest (NSDR)

- **What the research says.** Ten minutes of quiet wakeful rest right after learning improved memory for the material both shortly after and a week later [R10]. Sleep is strongly linked to memory consolidation [R11]. A small PET study of yoga nidra (the practice NSDR is modelled on) reported increased dopamine release in the ventral striatum [R12].
- **Huberman Lab.** Huberman popularised the term **NSDR — non-sleep deep rest** — for yoga-nidra-style practices [H2]. Statements about NSDR *restoring focus or replacing sleep* are at the popular-science stage; the primary evidence is small [R12].
- **In otask.** A **15-minute NSDR timer** in Cyber mode, timer presets for rest blocks, an evening section and a header that can hold your own sleep/rest anchors. The default 15 min is a convenient choice, not a prescribed dose — change it in the timer presets.
- **Caveats.** The yoga-nidra PET study is tiny; treat it as an interesting signal, not proof.

### 6. Make progress visible

- **What the research says.** A meta-analysis of 138 randomised studies (~20,000 participants) found that prompting people to **monitor goal progress** improved goal attainment (d ≈ 0.40), with larger effects when progress was *physically recorded* [R13]. Qualitative work on knowledge workers links perceived progress in meaningful work to better inner work life [R14]. Dopamine neurons signal reward *prediction errors* [R24].
- **Huberman Lab.** The *Controlling Your Dopamine For Motivation, Focus & Satisfaction* episode (#39) discusses dopamine peaks and baseline and how they shape motivation [H5]. The design takeaway we draw — *our interpretation, not Huberman's prescription* — is to prefer small, steady, effort-linked completion signals (a ring) over spiky, variable rewards (streak fireworks).
- **In otask.** Rings, the done log, the calendar, and weekly/monthly reports — all showing what you *did*.
- **Caveats.** That a filled ring specifically changes dopamine is a plausible story, not something this project tested.

### 7. Plan lightly, decide on the day

- **What the research says.** People systematically underestimate how long tasks take — the **planning fallacy** [R15]. But *specific if-then plans* ("implementation intentions") reliably help people act on goals [R16].
- **In otask.** The **on-the-spot** row is locked until the day arrives; pre-planning shows a *gentle note* (never a block); upcoming events are *dates*, not scheduled tasks. Day-of intentions (the heavy task, the board you drag from) are encouraged.
- **Caveats.** These two findings pull in different directions, which is why the note is a nudge you can switch off — the evidence supports *specific* near-term plans, not "never plan".

### 8. Quiet by default

- **What the research says.** Receiving a phone notification — even without checking it — impaired performance on an attention-demanding task in undergraduates [R17].
- **In otask.** No notifications unless **you** schedule a task reminder or start a timer.

### 9. Think on paper (without over-claiming)

- **What the research says.** A widely cited study found laptop note-takers did worse on conceptual questions than longhand note-takers [R18]; a direct replication did **not** find a handwriting advantage [R19]. So we do **not** claim handwriting makes you learn more.
- **In otask.** The pen exists for *flexibility and ownership* — circling a day, sketching a motion, a freehand header — because many people simply like thinking on paper.

### 10. Name the feeling, note what went well

- **What the research says.** Putting feelings into words ("affect labeling") reduced amygdala responses in an fMRI study [R20]; "three good things"-style exercises raised happiness in a randomised web study, with effects that are real but modest [R21].
- **In otask.** The **Evening** section: a mood emoji, an energy doodle and one *what went well* line. No score is ever computed from it.

### 11. A north star

- **What the research says.** Specific, challenging goals generally lead to higher performance than vague "do your best" goals [R22].
- **In otask.** The **years (northstar)** chain and the permanent header keep the long view in sight without turning it into a daily target.

### What otask does *not* claim

- That it improves focus, memory, mood, sleep or grades — it applies ideas from research; it hasn't measured outcomes.
- That Huberman Lab content is peer-reviewed. It is a popular science podcast hosted by Stanford neuroscientist Dr. Andrew Huberman. Where we lean on it we link the primary research when we can, and label the rest 🟠.
- That any one routine suits everyone. Customise it — that is the point of the 🎛 screen.

---

## How it's built

**Stack:** [Expo](https://expo.dev) SDK 58 · React Native 0.88 · TypeScript · [NativeWind](https://www.nativewind.dev) (Tailwind for RN) · [React Native Skia](https://shopify.github.io/react-native-skia/) (pen/ink) · Reanimated · `react-native-svg` · Immer · `expo-sqlite` (phone storage) · `expo-notifications` · `expo-file-system / sharing / print / document-picker / clipboard`. The **same code** runs on Android, iOS and the web (react-native-web + Skia's WebAssembly build).

```mermaid
flowchart LR
  UI[Screens and blocks<br/>PaperSpread · Drawer · Cyber · Modals] --> Store
  Store["store.tsx<br/>immer state + actions"] --> KV[(Storage<br/>phone: SQLite kv · web: localStorage)]
  Store --> Layout["layout.ts<br/>blocks · templates · labels"]
  UI --> Timers[timers.tsx<br/>end-time based]
  Timers --> Notif[Local notifications]
  UI --> Ink["InkCanvas (Skia)<br/>strokes · eraser"]
  UI --> Drag["Drag & drop<br/>PanZoom · Draggable · drop targets"]
  Store --> Report["report.ts / exporter.ts<br/>CSV · PDF · backup file"]
```

**Offline-first.** Everything is one JSON document (`otask.v2`) saved ~0.4 s after each change. There is no server. On the web a service worker caches the app so it loads without a connection.

**Data model (simplified).**

```
Persisted
├─ weeks[weekKey]      → days[7] (heavy task, tasks+rings, on-the-spot, done log, mood, reflection)
│                        bounties, routines (≤2 rows × ≤3 activities), doodle, stamps, stickies, cover
├─ header · scratch · events · notes         (permanent — same on every week)
├─ layout {left, center, drawer}             (blocks: order, size, hidden, custom data)
├─ labels (renamed titles) · templates (yours)
└─ settings (paper, week shape, ink, font, Cyber theme, timer presets, backups)
```

**Notable pieces**

| Piece | What it does |
|-------|--------------|
| `src/lib/parse.ts` | Parses `homework 3h 45minute` style lines into text, rings and minutes; parses event dates |
| `src/components/Drag.tsx` + `PanZoom.tsx` | Drag & drop that stays correct at any pan/zoom (finger → page coordinates → hit-test against measured drop targets) |
| `src/components/InkCanvas.tsx` | Skia ink layer; segment-based eraser; second finger hands off to pan/zoom |
| `src/lib/layout.ts` | Block catalog, default layout, built-in templates, template import/export |
| `src/lib/rekey.ts` | Re-buckets stored days when the first weekday changes (Mon ↔ Sun) |
| `src/timers.tsx` | Timers as end-timestamps (accurate across app switches) + local notifications |
| `*.web.ts(x)` | Browser-specific variants (storage, entry point) picked automatically by Metro |

**Project layout**

```
App.tsx · App.web.tsx      entry points (phone / browser)
src/
  Root.tsx                 providers, look (ink/font/accent), weekly-backup nudge
  store.tsx                state, persistence, all actions
  timers.tsx · types.ts
  components/              PaperSpread, PaperDrawer, Blocks, Modals, CyberHud, Header, Ink, Drag, PanZoom…
  lib/                     dates, parse, layout, report, exporter, remind, rekey, seed, kv(.web)…
public/                    web manifest, service worker, Skia wasm, icons
store/                     Play Store listing + privacy policy drafts
docs/screenshots/          images used in this README
scripts/make-screenshots.js
.github/workflows/         pages.yml · android-apk.yml · ci.yml
```

---

## Develop, build & publish

| Command | What it does |
|---------|--------------|
| `npm install` | Install dependencies |
| `npx expo start` | Dev server (Expo Go on a phone, `w` for the browser) |
| `npx tsc --noEmit` | Type-check |
| `npm run build:web` | Build the browser app into `./dist` |
| `npm run serve:web` | Serve `./dist` at <http://localhost:8081> |
| `node scripts/make-screenshots.js` | Regenerate `docs/screenshots` (needs `playwright`, see the script header) |

### Publish your copy

```bash
cd path/to/your/project-folder
git init -b main
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/helcurt7/OTASKv1.git
git push -u origin main
```

1. **Web app link:** on GitHub open **Settings → Pages → Build and deployment → Source: GitHub Actions**. The `pages.yml` workflow publishes the app to `https://helcurt7.github.io/OTASKv1/` on every push to `main`.
2. **Edit your name** in `LICENSE` if you'd like your real name there instead of your GitHub handle.

### Build the APK

The `android-apk.yml` workflow builds an installable APK on GitHub's servers (no Expo account):

- **By hand:** *Actions → Build Android APK → Run workflow*, then download the `otask-apk` artifact.
- **As a release:** `git tag v1.0.0 && git push origin v1.0.0` → the APK is attached to a **GitHub Release** (this is what [Option 2](#option-2--android-apk) links to).

You can also build in Expo's cloud (needs a free Expo account):

| Command | App icon |
|---------|----------|
| `npx eas-cli build -p android --profile offline-apk` | Black & white bullseye + "task" arrow |
| `npx eas-cli build -p android --profile offline-apk-navy` | Navy → purple gradient version |

A phone shows one icon per installed app, so the icon is chosen when you build. `python3 scripts/make-icon.py` regenerates both icon sets.

### Publishing to Google Play

Play needs an **AAB** (not an APK), your own package name and a privacy-policy URL. A listing draft and privacy policy are in [`store/`](store). Build with `npx eas-cli build -p android --profile production`. Change `android.package` in `app.json` (currently the placeholder `com.otask.planner`) *before* the first upload — it can never change afterwards.

---

## Known limitations

- **iOS:** the code is cross-platform, but native iOS builds are untested; use the web app (Add to Home Screen) on iPhone. A real iOS build needs an Apple Developer account.
- **Web storage** uses `localStorage` (~5 MB). Very heavy pen use over a long time could reach it — back up now and then.
- **Notifications on the web** (timers, task reminders) only fire while the app window/tab is open. The phone app uses local notifications that ring with the app closed.
- **No cloud sync.** Move data with the backup file. (A sync option would need an account and would end the "nothing leaves your device" promise, so it would be opt-in.)
- **Android timers/reminders** use local notifications; on some Android versions they can fire a little late unless the system allows exact alarms.
- **Cyber mode** follows your names and colours, but its screen layout is fixed.
- Drag-and-drop after scrolling a column on a phone, and the ink-colour/Cyber-theme variables on native, are verified in the browser but less tested on devices.
- The APK and Pages GitHub Actions are provided as written; the first run on your repository is the real test.

---

## References

Evidence labels match the table above. DOIs/links point to the paper's record.

**Papers and books**

- **[R1]** Wohl, M. J. A., Pychyl, T. A., & Bennett, S. H. (2010). I forgive myself, now I can study: How self-forgiveness for procrastinating can reduce future procrastination. *Personality and Individual Differences, 48*(7), 803–808. <https://doi.org/10.1016/j.paid.2010.01.029>
- **[R2]** Lally, P., van Jaarsveld, C. H. M., Potts, H. W. W., & Wardle, J. (2010). How are habits formed: Modelling habit formation in the real world. *European Journal of Social Psychology, 40*(6), 998–1009. <https://doi.org/10.1002/ejsp.674>
- **[R3]** Leroy, S. (2009). Why is it so hard to do my work? The challenge of attention residue when switching between work tasks. *Organizational Behavior and Human Decision Processes, 109*(2), 168–181. <https://ideas.repec.org/a/eee/jobhdp/v109y2009i2p168-181.html>
- **[R4]** Ophir, E., Nass, C., & Wagner, A. D. (2009). Cognitive control in media multitaskers. *PNAS, 106*(37), 15583–15587. <https://doi.org/10.1073/pnas.0903620106>
- **[R5]** Ericsson, K. A., Krampe, R. T., & Tesch-Römer, C. (1993). The role of deliberate practice in the acquisition of expert performance. *Psychological Review, 100*(3), 363–406.
- **[R6]** Kleitman, N. (1982). Basic rest-activity cycle — 22 years later. *Sleep, 5*(4), 311–317.
- **[R7]** Ariga, A., & Lleras, A. (2011). Brief and rare mental "breaks" keep you focused: Deactivation and reactivation of task goals preempt vigilance decrements. *Cognition, 118*(3), 439–443. <https://doi.org/10.1016/j.cognition.2010.12.007>
- **[R8]** Roediger, H. L., & Karpicke, J. D. (2006). Test-enhanced learning: Taking memory tests improves long-term retention. *Psychological Science, 17*(3), 249–255. <https://pubmed.ncbi.nlm.nih.gov/16507066/>
- **[R9]** Karpicke, J. D., & Blunt, J. R. (2011). Retrieval practice produces more learning than elaborative studying with concept mapping. *Science, 331*(6018), 772–775. <https://pubmed.ncbi.nlm.nih.gov/21252317/>
- **[R10]** Dewar, M., Alber, J., Butler, C., Cowan, N., & Della Sala, S. (2012). Brief wakeful resting boosts new memories over the long term. *Psychological Science, 23*(9), 955–960. <https://doi.org/10.1177/0956797612441220>
- **[R11]** Diekelmann, S., & Born, J. (2010). The memory function of sleep. *Nature Reviews Neuroscience, 11*(2), 114–126. <https://doi.org/10.1038/nrn2762>
- **[R12]** Kjaer, T. W., Bertelsen, C., Piccini, P., Brooks, D., Alving, J., & Lou, H. C. (2002). Increased dopamine tone during meditation-induced change of consciousness. *Cognitive Brain Research, 13*(2), 255–259. <https://pubmed.ncbi.nlm.nih.gov/11958969/>
- **[R13]** Harkin, B., Webb, T. L., Chang, B. P. I., et al. (2016). Does monitoring goal progress promote goal attainment? A meta-analysis of the experimental evidence. *Psychological Bulletin, 142*(2), 198–229. <https://eprints.whiterose.ac.uk/id/eprint/87431/>
- **[R14]** Amabile, T., & Kramer, S. (2011). *The Progress Principle: Using Small Wins to Ignite Joy, Engagement, and Creativity at Work.* Harvard Business Review Press.
- **[R15]** Buehler, R., Griffin, D., & Ross, M. (1994). Exploring the "planning fallacy": Why people underestimate their task completion times. *Journal of Personality and Social Psychology, 67*(3), 366–381.
- **[R16]** Gollwitzer, P. M. (1999). Implementation intentions: Strong effects of simple plans. *American Psychologist, 54*(7), 493–503.
- **[R17]** Stothart, C., Mitchum, A., & Yehnert, C. (2015). The attentional cost of receiving a cell phone notification. *Journal of Experimental Psychology: Human Perception and Performance, 41*(4), 893–897. <https://doi.org/10.1037/xhp0000100>
- **[R18]** Mueller, P. A., & Oppenheimer, D. M. (2014). The pen is mightier than the keyboard: Advantages of longhand over laptop note taking. *Psychological Science, 25*(6), 1159–1168.
- **[R19]** Urry, H. L., et al. (2021). Don't ditch the laptop just yet: A direct replication of Mueller and Oppenheimer's (2014) Study 1 and an extension to Study 2. *Psychological Science, 32*(3), 326–339. <https://doi.org/10.1177/0956797620965541>
- **[R20]** Lieberman, M. D., Eisenberger, N. I., Crockett, M. J., et al. (2007). Putting feelings into words: Affect labeling disrupts amygdala activity in response to affective stimuli. *Psychological Science, 18*(5), 421–428.
- **[R21]** Seligman, M. E. P., Steen, T. A., Park, N., & Peterson, C. (2005). Positive psychology progress: Empirical validation of interventions. *American Psychologist, 60*(5), 410–421.
- **[R22]** Locke, E. A., & Latham, G. P. (2002). Building a practically useful theory of goal setting and task motivation. *American Psychologist, 57*(9), 705–717.
- **[R23]** Deci, E. L., Koestner, R., & Ryan, R. M. (1999). A meta-analytic review of experiments examining the effects of extrinsic rewards on intrinsic motivation. *Psychological Bulletin, 125*(6), 627–668. <https://pubmed.ncbi.nlm.nih.gov/10589297/>
- **[R24]** Schultz, W., Dayan, P., & Montague, P. R. (1997). A neural substrate of prediction and reward. *Science, 275*(5306), 1593–1599.

**Huberman Lab** *(science-communication podcast by Dr. Andrew Huberman, Stanford School of Medicine — a secondary source; check the primary papers it cites)*

- **[H1]** Focus Toolkit: Tools to Improve Your Focus & Concentration (Episode #88, Sep 5 2022) — <https://www.hubermanlab.com/episode/focus-toolkit-tools-to-improve-your-focus-and-concentration>
- **[H2]** What is non-sleep deep rest (NSDR)? — <https://www.hubermanlab.com/nsdr> · and *Non-Sleep Deep Rest (NSDR) and Naps* — <https://www.hubermanlab.com/subtopics/non-sleep-deep-rest-nsdr-and-naps>
- **[H3]** Ultradian Cycles and Deep Work — <https://www.hubermanlab.com/subtopics/ultradian-cycles-and-deep-work>
- **[H4]** Optimize Your Learning & Creativity With Science-Based Tools — <https://hubermanlab.com/optimize-your-learning-and-creativity-with-science-based-tools/>
- **[H5]** Controlling Your Dopamine For Motivation, Focus & Satisfaction (Episode #39, Sep 27 2021) — <https://www.hubermanlab.com/episode/controlling-your-dopamine-for-motivation-focus-and-satisfaction>

---

## Credits & license

- Code: [MIT License](LICENSE).
- Fonts (SIL Open Font License): [Patrick Hand](https://fonts.google.com/specimen/Patrick+Hand), [Caveat](https://fonts.google.com/specimen/Caveat), [Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk), [JetBrains Mono](https://www.jetbrains.com/lp/mono/).
- Built with [Expo](https://expo.dev), [React Native](https://reactnative.dev), [NativeWind](https://www.nativewind.dev), [React Native Skia](https://shopify.github.io/react-native-skia/), [Reanimated](https://docs.swmansion.com/react-native-reanimated/), [Immer](https://immerjs.github.io/immer/) and [react-native-web](https://necolas.github.io/react-native-web/).
- Contributions are welcome — open an issue or a pull request. Please keep the spirit: **no guilt mechanics.**

*Disclaimer: otask is a planning tool, not a medical or therapeutic product. If you struggle with attention, mood or sleep, talk to a qualified professional.*
