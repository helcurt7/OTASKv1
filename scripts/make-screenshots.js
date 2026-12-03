// Regenerates docs/screenshots/*. Needs: playwright (npm i -D playwright), a web build served at http://localhost:8099
//   npx expo export -p web --output-dir dist && python3 -m http.server 8099 -d dist &
//   node scripts/make-screenshots.js
const { chromium } = require('playwright');
const OUT = process.argv[2] || 'docs/screenshots';
const URL = 'http://localhost:8099/';

// ---- sample data written straight into the app's storage, so the shots show a lived-in page ----
function seed() {
  const raw = JSON.parse(localStorage.getItem('otask.v2'));
  const uid = (() => { let i = Date.now(); return () => ++i; })();
  const wk = Object.values(raw.weeks)[0];
  const today = new Date(); const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const add = (n) => { const d = new Date(today); d.setDate(d.getDate() + n); return iso(d); };
  const ti = (today.getDay() + 6) % 7;
  const task = (text, rings, filled, minutes) => ({ id: uid(), text, rings: Array.from({ length: rings }, (_, i) => i < filled), minutes });
  wk.bounties = [task('Raft Leader Election', 3, 1, 45), task('SQL query planner notes', 2, 0, 30), task('Write CTF report', 2, 0, 90), task('Zero-Copy Ring Buffer', 1, 0)];
  const d = wk.days[ti];
  d.normalTasks = [task('Gym 5x5 Session', 1, 0), task('Review heap invariants', 2, 1, 30), task('Read paper: Raft', 3, 2, 60)];
  d.doneLog = [{ id: uid(), time: '08:40', text: 'Morning walk + 15m NSDR' }, { id: uid(), time: '10:15', text: 'Review CSP nonces' }, { id: uid(), time: '11:30', text: '⏲ rice · 15m' }];
  d.mood = '🙂'; d.reflect = 'Finished the lock-lease notes before lunch.';
  wk.days.forEach((x, i) => { if (i < ti) { x.mood = ['😀', '🙂', '😐'][i % 3]; x.reflect = i === 0 ? 'Cache invalidation finally clicked.' : ''; } });
  raw.events = [{ id: uid(), title: 'CTF finals', date: add(23), done: false }, { id: uid(), title: 'Hackathon', date: add(41), done: false }, { id: uid(), title: 'Dentist', date: add(6), done: false }];
  raw.scratch = 'ideas\n• try a 5-min blank-page recall before opening notes\n• walk after lunch\n• ask about the lab slot';
  raw.header = { text: 'Small steps, every day.', ink: [{ id: uid(), w: 1.8, c: '#2563EB', pts: [10, 62, 40, 64, 80, 61, 120, 64, 160, 62, 200, 64, 240, 61] }] };
  // a drawn stick-man for the first routine
  const man = [[120, 50, 133, 50, 140, 62, 133, 74, 120, 74, 107, 74, 100, 62, 107, 50, 120, 50], [120, 74, 120, 140], [120, 90, 80, 70], [120, 90, 160, 70], [120, 140, 90, 190], [120, 140, 150, 190]];
  const r = wk.routines[0]; r.exercises[0].ink = man.map((p) => ({ id: uid(), w: 3, pts: p })); r.exercises[0].dots = [true, false];
  r.exercises[2].dots = [true, true, false];
  // page doodles (design coordinates 720x800)
  const loop = (cx, cy, rx, ry) => { const pts = []; for (let a = -0.3; a < 6.6; a += 0.25) pts.push(cx + rx * Math.cos(a) * (1 + 0.03 * Math.sin(a * 3)), cy + ry * Math.sin(a)); return pts; };
  wk.doodle = [
    { id: uid(), w: 2.2, c: '#DC2626', pts: loop(438, 236, 34, 56) },
    { id: uid(), w: 2.2, c: '#DC2626', pts: [520, 190, 490, 215, 470, 232, 480, 214, 470, 232, 488, 236] },
    { id: uid(), w: 14, a: 0.35, c: '#FACC15', pts: [304, 92, 420, 92] },
  ];
  wk.stamps = [{ id: uid(), x: 560, y: 205, ch: '⭐' }, { id: uid(), x: 612, y: 520, ch: '✔' }, { id: uid(), x: 664, y: 300, ch: '❗' }];
  wk.stickies = [{ id: uid(), x: 556, y: 560, text: 'buy rice\nlab slot?' }];
  raw.notes = [{ id: uid(), title: 'Cooking plan', body: '6:00 rice on\n6:20 chop veg\n6:35 sauce (low heat)\n6:55 plate + eat 🍚', ink: [], created: Date.now() - 3600e3, updated: Date.now() - 600e3 }];
  localStorage.setItem('otask.v2', JSON.stringify(raw));
}

(async () => {
  const b = await chromium.launch();
  const mk = async (opts) => { const ctx = await b.newContext(opts); const p = await ctx.newPage(); p.on('dialog', (d) => d.accept()); return p; };
  const desk = { viewport: { width: 1280, height: 820 } };
  const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
  const shot = (p, name, clip) => p.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 84, ...(clip ? { clip } : {}) });
  const ready = async (p) => { await p.goto(URL); await p.waitForSelector('text=weekly bounty board', { timeout: 30000 }); await p.waitForTimeout(900); };
  const seeded = async (p) => { await ready(p); await p.evaluate(seed); await p.reload(); await p.waitForSelector('text=weekly bounty board'); await p.waitForTimeout(1500); };

  // ---- desktop ----
  let p = await mk(desk); await seeded(p);
  await shot(p, '01-paper-desktop');
  await p.locator('text=🎛').first().click(); await p.waitForSelector('text=🎛 customize'); await p.waitForTimeout(300);
  await shot(p, '12-customize', { x: 250, y: 0, width: 780, height: 820 });
  await p.click('text=✕ Close'); await p.waitForTimeout(300);
  await p.locator('text=▦ Layout').click(); await p.waitForTimeout(500); await shot(p, '13-edit-layout'); await p.locator('text=Done').first().click();
  await p.locator('text=⏲').first().click(); await p.waitForSelector('text=⏲ timers');
  await p.fill('input[placeholder^="name"]', 'cooking'); await p.click('text=▶ Start session');
  await p.fill('input[placeholder^="name"]', 'rice'); await p.locator('text=/^15$/').last().click();
  await p.fill('input[placeholder^="name"]', 'sauce'); await p.locator('text=/^5$/').last().click(); await p.waitForTimeout(1500);
  await shot(p, '08-timers', { x: 250, y: 0, width: 780, height: 820 }); await p.click('text=✕ Close');
  await p.locator('text=📅').first().click(); await p.waitForSelector('text=📅 calendar'); await p.waitForTimeout(400); await shot(p, '09-calendar', { x: 250, y: 0, width: 780, height: 820 }); await p.click('text=✕ Close');
  await p.locator('text=📝').first().click(); await p.waitForTimeout(300); await p.locator('text=Cooking plan').first().click(); await p.waitForTimeout(400); await shot(p, '10-notepad', { x: 250, y: 0, width: 780, height: 560 }); await p.keyboard.press('Escape');
  await p.close();

  // ---- phone ----
  p = await mk(phone); await seeded(p);
  await shot(p, '02-paper-phone');
  await p.locator('text=/☰/').first().click(); await p.waitForTimeout(700); await shot(p, '03-drawer-phone'); await p.mouse.click(380, 400); await p.waitForTimeout(300);
  const box = await p.locator('text=double-tap to write').first().boundingBox().catch(() => null);
  if (box) { await p.touchscreen.tap(box.x + 10, box.y + 4); await p.waitForTimeout(100); await p.touchscreen.tap(box.x + 10, box.y + 4); }
  else { const sc = await p.locator('text=try a 5-min').first().boundingBox(); await p.touchscreen.tap(sc.x + 10, sc.y + 4); await p.waitForTimeout(100); await p.touchscreen.tap(sc.x + 10, sc.y + 4); }
  await p.waitForSelector('text=Permanent notes'); await p.waitForTimeout(300); await shot(p, '04-typing-phone'); await p.locator('text=/^Done$/').last().click();
  await p.click('text=⚡ Cyber'); await p.waitForTimeout(900); await shot(p, '14-cyber-phone');
  await p.locator('text=Done Log').click(); await p.waitForTimeout(500); await shot(p, '15-cyber-donelog');
  await p.close();

  // ---- close-ups from desktop at higher zoom ----
  p = await mk({ viewport: { width: 1280, height: 820 }, deviceScaleFactor: 2 }); await seeded(p);
  await shot(p, '05-board-days', { x: 330, y: 127, width: 620, height: 520 });
  await shot(p, '06-routines-notes', { x: 330, y: 400, width: 250, height: 420 });
  await p.click('text=Eraser'); await p.waitForTimeout(100);
  await shot(p, '07-toolbar', { x: 0, y: 48, width: 1280, height: 80 });
  await p.close();
  await b.close();
  console.log('done');
})().catch((e) => { console.error(e); process.exit(1); });
