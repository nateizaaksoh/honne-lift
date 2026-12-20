/* HONNE Lift — on-device lift and body-composition tracker. Vanilla JS, no build step. */
(function () {
  'use strict';

  const KEY = 'honne-lift-v1';
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const Cap = window.Capacitor;
  const native = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  const P = {};
  if (native && window.capacitorExports && window.capacitorExports.registerPlugin) {
    ['Filesystem', 'Share', 'Haptics', 'App', 'CapacitorUpdater'].forEach((n) => { try { P[n] = window.capacitorExports.registerPlugin(n); } catch (e) {} });
  }

  // ---------- state ----------
  function defaults() {
    return {
      version: 1,
      program: JSON.parse(JSON.stringify(window.DEFAULT_PROGRAM)),
      cardioPlan: window.DEFAULT_CARDIO ? JSON.parse(JSON.stringify(window.DEFAULT_CARDIO)) : null,
      cardio: [],
      sessions: [],
      body: [],
      active: null,
      goals: { bfTarget: 13.5, targetDate: '2027-06-30', startBf: 20, startWeight: 67, lifts: [] },
      profile: { height: 174, sex: 'm' },
      settings: { theme: 'system' }
    };
  }
  let S;
  try { S = Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || 'null') || {}); }
  catch (e) { S = defaults(); }
  if (!S.cardio) S.cardio = [];
  if (!S.settings) S.settings = { theme: 'system' };
  if (!S.schedule) S.schedule = {};
  if (!S.cardioPlan && window.DEFAULT_CARDIO) S.cardioPlan = JSON.parse(JSON.stringify(window.DEFAULT_CARDIO));
  function save() { localStorage.setItem(KEY, JSON.stringify(S)); }

  let tab = 'today';
  let histEx = null;
  let timer = null; // {end, total, label}
  let timerTick = null;

  // ---------- utils ----------
  const $ = (sel, el = document) => el.querySelector(sel);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const pad = (n) => String(n).padStart(2, '0');
  function iso(d = new Date()) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseISO(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
  function fmtDate(s, withDay) { const d = parseISO(s); return (withDay ? DAY_NAMES[d.getDay()] + ' ' : '') + d.getDate() + ' ' + MONTHS[d.getMonth()]; }
  function daysBetween(a, b) { return Math.round((parseISO(b) - parseISO(a)) / 86400000); }
  const num = (v) => { const n = parseFloat(v); return isFinite(n) ? n : null; };
  const r1 = (n) => Math.round(n * 10) / 10;
  const kg = (n) => (n == null ? '—' : (Math.round(n * 100) / 100).toString());
  function e1rm(w, r) { if (!w || !r) return 0; return r === 1 ? w : w * (1 + r / 30); }
  function fmtRest(s) { return Math.floor(s / 60) + ':' + pad(s % 60); }

  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
  }
  function buzz(ms) {
    try { if (P.Haptics) P.Haptics.vibrate({ duration: ms || 300 }); else if (navigator.vibrate) navigator.vibrate(ms || 300); } catch (e) {}
  }
  function beep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.25].forEach((t) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
        g.gain.setValueAtTime(0.15, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.2);
        o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.2);
      });
    } catch (e) {}
  }

  const ICON = {
    today: '<path d="M8 2v4M16 2v4"/><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M3 10h18"/>',
    history: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',
    body: '<circle cx="12" cy="5" r="2"/><path d="M8 22l1-9-3-3 2-2 4 2 4-2 2 2-3 3 1 9"/>',
    goals: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
    play: '<path d="M6 3l14 9-14 9z"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M10 2h4"/>'
  };
  const icon = (n, cls = 'icon') => `<svg class="${cls}" viewBox="0 0 24 24">${ICON[n]}</svg>`;

  // ---------- theme ----------
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function applyTheme() {
    const pref = (S.settings && S.settings.theme) || 'system';
    const dark = pref === 'dark' || (pref === 'system' && mq && mq.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const bg = dark ? '#151311' : '#f5f0e8';
    const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = bg;
    try {
      const SB = window.capacitorExports && window.capacitorExports.SystemBars;
      if (native && SB && SB.setStyle) SB.setStyle({ style: dark ? 'DARK' : 'LIGHT' });
    } catch (e) {}
  }
  if (mq && mq.addEventListener) mq.addEventListener('change', () => { applyTheme(); render(); });

  // ---------- program helpers ----------
  function blockWeek(dateISO) {
    const p = S.program; if (!p.startDate) return 1;
    const w = Math.floor(daysBetween(p.startDate, dateISO) / 7) + 1;
    return Math.max(1, Math.min(p.weeks || 99, w));
  }
  function target(ex, week) {
    const i = week - 1;
    return {
      sets: (ex.setsByWeek && ex.setsByWeek[i]) || ex.sets || 3,
      repMin: ex.repMin || 8, repMax: ex.repMax || ex.repMin || 10,
      rpe: (ex.rpeByWeek && ex.rpeByWeek[i]) || ex.rpe || 8,
      rest: ex.rest || 90, increment: ex.increment || 2.5
    };
  }
  function dayById(id) { return S.program.days.find((d) => d.id === id); }
  function scheduledToday() { const wd = new Date().getDay(); return S.program.days.find((d) => d.weekday === wd); }
  function nextScheduled() {
    const wd = new Date().getDay();
    for (let k = 1; k <= 7; k++) { const d = S.program.days.find((x) => x.weekday === (wd + k) % 7); if (d) return { day: d, inDays: k }; }
    return null;
  }

  // ---------- cardio helpers ----------
  function cardioWeek(dateISO) {
    const c = S.cardioPlan; if (!c || !c.startDate) return 1;
    return Math.max(1, Math.min(c.weeks || 99, Math.floor(daysBetween(c.startDate, dateISO) / 7) + 1));
  }
  function cardioFor(dateISO) {
    const c = S.cardioPlan; if (!c) return null;
    const wd = parseISO(dateISO).getDay(); const s = c.sessions.find((x) => x.weekday === wd); if (!s) return null;
    const wk = cardioWeek(dateISO);
    const started = !c.startDate || daysBetween(c.startDate, dateISO) >= 0;
    const mins = (s.minutesByWeek && s.minutesByWeek[wk - 1]) || s.minutes || 30;
    const b = c.benchmark;
    if (b && b.weeks && b.weeks.includes(wk) && wd === 3) return { session: s, week: wk, minutes: 30, benchmark: true, name: b.name, settings: b.protocol, notes: b.interpretation, started };
    return { session: s, week: wk, minutes: mins, benchmark: false, name: s.name, settings: s.settings, notes: s.notes, started };
  }
  function cardioSheet(dateISO, sid, item) {
    const plan = S.cardioPlan;
    let c = item ? { session: { id: item.id, modality: item.modality || (item.type === 'hike' ? 'trail' : '') }, week: item.week, minutes: item.minutes, benchmark: item.benchmark, name: item.name, settings: item.settings, notes: item.notes, planWeek: item.wISO } : cardioFor(dateISO);
    if (item) sid = null;
    if (sid && plan) { const s = plan.sessions.find((x) => x.id === sid); if (s && (!c || c.session.id !== sid)) { const wk = cardioWeek(dateISO); c = { session: s, week: wk, minutes: (s.minutesByWeek && s.minutesByWeek[wk - 1]) || 30, benchmark: false, name: s.name, settings: s.settings, notes: s.notes }; } }
    const last = S.cardio.slice().sort((a, b) => (a.date < b.date ? -1 : 1)).filter((x) => !c || x.sessionId === c.session.id).pop();
    sheet(`<span class="eyebrow">${c ? (c.benchmark ? 'Benchmark' : 'Zone 2') + ' · week ' + c.week : 'Cardio'}</span><h2>${esc(c ? c.name : 'Cardio session')}</h2>
      ${c && c.settings ? `<p class="small">${esc(c.settings)}</p>` : ''}${plan && plan.zone2 && !(c && c.benchmark) ? `<p class="small mute">${esc(plan.zone2)}</p>` : ''}
      ${last ? `<p class="num small mute">Last: ${fmtDate(last.date)} · ${last.minutes} min${last.avgHr ? ' · ' + last.avgHr + ' bpm' : ''}${cardioSummary(last) ? ' · ' + esc(cardioSummary(last)) : ''}${last.rpe ? ' · RPE ' + last.rpe : ''}</p>` : ''}
      <label class="field"><span>Date</span><input type="date" id="c-date" value="${dateISO}"></label>
      <div class="grid3"><label class="field"><span>Minutes</span><input type="number" inputmode="numeric" id="c-min" value="${c ? c.minutes : 30}"></label>
      <label class="field"><span>Avg HR</span><input type="number" inputmode="numeric" id="c-hr" placeholder="${c && c.benchmark ? 'min 10–30' : 'optional'}"></label>
      <label class="field"><span>RPE</span><input type="number" inputmode="decimal" step="0.5" id="c-rpe" placeholder="${c && c.benchmark ? 'at end' : '3–4'}"></label></div>
      ${cardioFields(c, last)}
      <input type="hidden" id="c-sid" value="${c ? c.session.id : ''}"><input type="hidden" id="c-bench" value="${c && c.benchmark ? '1' : ''}"><input type="hidden" id="c-name" value="${esc(c ? c.name : 'Cardio')}"><input type="hidden" id="c-pw" value="${c && c.planWeek ? c.planWeek : ''}">
      <div class="row" style="margin-top:16px"><button class="btn ghost grow" data-act="close-sheet">Cancel</button><button class="btn primary grow" data-act="save-cardio">Save</button></div>`);
  }
  function defaultCardioType(c) {
    const mod = (c && c.session && c.session.modality) || '';
    if (c && c.benchmark) return 'treadmill';
    if (/^stair/.test(mod)) return 'stairs';
    if (/trail/.test(mod) && !/treadmill/.test(mod)) return 'hike';
    return 'treadmill';
  }
  function cardioFields(c, last) {
    const ty = (last && last.type) || defaultCardioType(c);
    const v = (k, d) => esc(last && last.type === ty && last[k] != null ? last[k] : d);
    const bench = c && c.benchmark;
    return `<input type="hidden" id="c-type" value="${ty}"><div class="seg" style="margin-bottom:12px">${[['treadmill', 'Treadmill'], ['stairs', 'Stairs'], ['hike', 'Hike']].map(([k, l]) => `<button class="${k === ty ? 'on' : ''}" data-act="c-type" data-t="${k}">${l}</button>`).join('')}</div>
      <div class="grid3 cf cf-treadmill" ${ty !== 'treadmill' ? 'hidden' : ''}><label class="field"><span>Incline %</span><input type="number" inputmode="decimal" step="0.5" id="c-inc" value="${bench ? 12 : v('incline', '')}"></label><label class="field"><span>Speed km/h</span><input type="number" inputmode="decimal" step="0.1" id="c-spd" value="${bench ? 5 : v('speed', '')}"></label><label class="field"><span>Pack kg</span><input type="number" inputmode="decimal" id="c-pack1" value="${v('packKg', '')}" placeholder="0"></label></div>
      <div class="grid3 cf cf-stairs" ${ty !== 'stairs' ? 'hidden' : ''}><label class="field"><span>Floors</span><input type="number" inputmode="numeric" id="c-floors" placeholder="from display"></label><label class="field"><span>Level</span><input type="number" inputmode="numeric" id="c-level" value="${v('level', '')}"></label><label class="field"><span>Pack kg</span><input type="number" inputmode="decimal" id="c-pack2" value="${v('packKg', '')}" placeholder="0"></label></div>
      <div class="grid3 cf cf-hike" ${ty !== 'hike' ? 'hidden' : ''}><label class="field"><span>Distance km</span><input type="number" inputmode="decimal" step="0.1" id="c-dist"></label><label class="field"><span>Gain m</span><input type="number" inputmode="numeric" id="c-gain"></label><label class="field"><span>Pack kg</span><input type="number" inputmode="decimal" id="c-pack3" value="${v('packKg', '')}" placeholder="0"></label></div>
      <p class="small mute" style="margin:0">Vertical metres: treadmill = distance × incline, stairs ≈ 3 m per floor, hike = gain you enter.</p>`;
  }
  function vertOf(x) {
    if (x.vert != null) return x.vert;
    if (x.type === 'treadmill' && x.incline && x.speed) return Math.round((x.speed * x.minutes / 60) * (x.incline / 100) * 1000);
    if (x.type === 'stairs' && x.floors) return Math.round(x.floors * 3);
    if (x.type === 'hike' && x.gainM) return x.gainM;
    return null;
  }
  function cardioSummary(x) {
    if (x.type === 'treadmill' && x.incline) return x.incline + '% · ' + (x.speed || '?') + ' km/h';
    if (x.type === 'stairs') return (x.floors ? x.floors + ' floors' : '') + (x.level ? ' · L' + x.level : '');
    if (x.type === 'hike') return (x.distKm ? x.distKm + ' km' : '') + (x.gainM ? ' · +' + x.gainM + ' m' : '');
    return x.setting || '';
  }
  function cardioCard(dateISO) {
    const c = cardioFor(dateISO); if (!c || c.started === false) return '';
    const done = S.cardio.find((x) => x.date === dateISO);
    return `<div class="card"><div class="card-head"><h3>${esc(c.name)}</h3><span class="tag ${done ? 'sage' : ''}">${done ? 'Done' : c.benchmark ? 'Benchmark' : 'Zone 2'}</span></div>
      <p class="small mute" style="margin:0 0 12px">${done ? done.minutes + ' min' + (done.avgHr ? ' · ' + done.avgHr + ' bpm' : '') + (done.rpe ? ' · RPE ' + done.rpe : '') : c.minutes + ' min · ' + esc(c.settings || '')}</p>
      ${done ? '' : `<button class="btn primary block" data-act="log-cardio">Log cardio</button>`}</div>`;
  }

  // ---------- history helpers ----------
  const sortedSessions = () => S.sessions.slice().sort((a, b) => (a.date + a.startedAt < b.date + b.startedAt ? -1 : 1));
  function lastPerf(name, excludeId) {
    const ss = sortedSessions();
    for (let i = ss.length - 1; i >= 0; i--) {
      if (ss[i].id === excludeId) continue;
      const e = ss[i].entries.find((x) => x.name === name);
      if (e && e.sets.some((s) => s.done)) return { date: ss[i].date, sets: e.sets.filter((s) => s.done), target: e.target };
    }
    return null;
  }
  function bestE1rm(name) {
    let best = 0;
    S.sessions.forEach((s) => s.entries.forEach((e) => { if (e.name === name) e.sets.forEach((x) => { if (x.done) best = Math.max(best, e1rm(num(x.w), num(x.r))); }); }));
    return best;
  }
  function exerciseSeries(name) {
    const out = [];
    sortedSessions().forEach((s) => {
      const e = s.entries.find((x) => x.name === name); if (!e) return;
      let best = 0, top = null;
      e.sets.forEach((x) => {
        if (!x.done) return;
        const w = num(x.w), r = num(x.r), v = e1rm(w, r);
        if (v > best) best = v;
        if (!top || w > top.w || (w === top.w && r > top.r)) top = { w, r, rpe: x.rpe };
      });
      if (best) out.push({ date: s.date, e1rm: best, top, vol: e.sets.reduce((a, x) => a + (x.done ? (num(x.w) || 0) * (num(x.r) || 0) : 0), 0) });
    });
    return out;
  }
  function allExerciseNames() {
    const set = new Set();
    S.program.days.forEach((d) => d.exercises.forEach((e) => set.add(e.name)));
    S.sessions.forEach((s) => s.entries.forEach((e) => set.add(e.name)));
    return [...set];
  }

  // Double-progression cue from the last performance
  function isDeload(week) {
    const n = S.program.weekNotes && S.program.weekNotes[String(week)];
    return !!(n && /^deload/i.test(n));
  }
  function progression(name, t, excludeId, week) {
    const last = lastPerf(name, excludeId);
    if (last && week && isDeload(week)) {
      const tw = Math.max(...last.sets.map((s) => num(s.w) || 0));
      const w = Math.round((tw * 0.9) / 1.25) * 1.25;
      return { kind: 'hold', text: 'Deload week. About 90% of last load: ' + kg(w) + ' kg, ' + t.sets + ' sets, stop well short of failure.', weight: w };
    }
    if (!last) return { kind: 'new', text: 'First time logged. Pick a weight you could do for ' + (t.repMax + 2) + ' reps, and stop at RPE ' + t.rpe + '.', weight: null };
    const ws = last.sets;
    const topW = Math.max(...ws.map((s) => num(s.w) || 0));
    const atTop = ws.filter((s) => (num(s.w) || 0) === topW);
    const lt = last.target || t; // judge last session against the target it was set
    const allTop = atTop.length >= (lt.sets || t.sets) && atTop.every((s) => (num(s.r) || 0) >= (lt.repMax || t.repMax) && (num(s.rpe) == null || num(s.rpe) <= (lt.rpe || t.rpe)));
    if (allTop) return { kind: 'up', text: 'All sets hit ' + (lt.repMax || t.repMax) + ' at or under RPE ' + (lt.rpe || t.rpe) + ' last time. Add ' + t.increment + ' kg: ' + kg(topW + t.increment) + ' kg for ' + t.repMin + '+ reps.', weight: topW + t.increment };
    const grinding = atTop.some((s) => (num(s.r) || 0) < t.repMin && num(s.rpe) != null && num(s.rpe) >= 9.5);
    if (grinding) return { kind: 'hold', text: 'Last time fell under ' + t.repMin + ' reps at RPE 9.5+. Hold ' + kg(topW) + ' kg, or drop ' + t.increment + ' kg if sleep or recovery was poor.', weight: topW };
    const reps = atTop.map((s) => s.r).join(', ');
    return { kind: 'hold', text: 'Stay at ' + kg(topW) + ' kg and add reps. Last: ' + reps + '. Target ' + t.repMax + ' on every set.', weight: topW };
  }

  // ---------- body helpers ----------
  function navyBf(waist, neck, height) {
    if (!waist || !neck || !height || waist <= neck) return null;
    return 495 / (1.0324 - 0.19077 * Math.log10(waist - neck) + 0.15456 * Math.log10(height)) - 450;
  }
  function bfOf(entry) { return num(entry.bf) != null ? num(entry.bf) : navyBf(num(entry.waist), num(entry.neck), S.profile.height); }
  const sortedBody = () => S.body.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
  function avgWeight(days, endISO) {
    const end = endISO || iso();
    const xs = S.body.filter((b) => num(b.weight) != null && daysBetween(b.date, end) >= 0 && daysBetween(b.date, end) < days);
    return xs.length ? xs.reduce((a, b) => a + num(b.weight), 0) / xs.length : null;
  }
  function latest(field) {
    const b = sortedBody().reverse().find((x) => (field === 'bf' ? bfOf(x) != null : num(x[field]) != null));
    return b ? { date: b.date, v: field === 'bf' ? bfOf(b) : num(b[field]) } : null;
  }
  function weeklyRate() {
    const now = avgWeight(7), prev = avgWeight(7, iso(new Date(Date.now() - 14 * 86400000)));
    if (now == null || prev == null) return null;
    return (now - prev) / 2;
  }

  // ---------- chart ----------
  function lineChart(series, opts = {}) {
    const W = 600, H = 220, L = 44, R = 12, T = 14, B = 28;
    const all = series.flatMap((s) => s.points);
    if (all.length < 1) return '<div class="empty small">Not enough data yet.</div>';
    let xs = all.map((p) => p.x), ys = all.map((p) => p.y);
    if (opts.goal != null) ys.push(opts.goal.y);
    if (opts.goal && opts.goal.x) xs.push(opts.goal.x);
    let x0 = Math.min(...xs), x1 = Math.max(...xs); if (x1 === x0) { x0 -= 86400000 * 3; x1 += 86400000 * 3; }
    let y0 = Math.min(...ys), y1 = Math.max(...ys); const padY = (y1 - y0) * 0.12 || 1; y0 -= padY; y1 += padY;
    const X = (x) => L + ((x - x0) / (x1 - x0)) * (W - L - R);
    const Y = (y) => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
    let g = '';
    for (let i = 0; i <= 3; i++) {
      const yv = y0 + ((y1 - y0) * i) / 3, yy = Y(yv);
      g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="var(--hair)" stroke-width="1"/>`;
      g += `<text x="${L - 8}" y="${yy + 4}" text-anchor="end" font-family="JetBrains Mono" font-size="11" fill="var(--ink-mute)">${r1(yv)}</text>`;
    }
    const d0 = new Date(x0), d1 = new Date(x1);
    g += `<text x="${L}" y="${H - 8}" font-family="JetBrains Mono" font-size="11" fill="var(--ink-mute)">${d0.getDate()} ${MONTHS[d0.getMonth()]}</text>`;
    g += `<text x="${W - R}" y="${H - 8}" text-anchor="end" font-family="JetBrains Mono" font-size="11" fill="var(--ink-mute)">${d1.getDate()} ${MONTHS[d1.getMonth()]}</text>`;
    if (opts.goal) {
      const gy = Y(opts.goal.y);
      g += `<line x1="${L}" x2="${W - R}" y1="${gy}" y2="${gy}" stroke="var(--teal-deep)" stroke-width="1.5" stroke-dasharray="4 4"/>`;
      g += `<text x="${W - R}" y="${gy - 6}" text-anchor="end" font-family="JetBrains Mono" font-size="11" fill="var(--teal-deep)">${esc(opts.goal.label)}</text>`;
    }
    series.forEach((s) => {
      const pts = s.points.slice().sort((a, b) => a.x - b.x);
      if (pts.length > 1) g += `<polyline fill="none" stroke="${s.color}" stroke-width="${s.width || 2}" stroke-linejoin="round" stroke-linecap="round" points="${pts.map((p) => X(p.x) + ',' + Y(p.y)).join(' ')}"/>`;
      if (s.dots !== false) pts.forEach((p) => { g += `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${p.pr ? 5 : 3}" fill="${p.pr ? 'var(--teal)' : s.color}" stroke="${p.pr ? 'var(--ink)' : 'none'}" stroke-width="1.25"/>`; });
    });
    const cs = getComputedStyle(document.documentElement);
    g = g.replace(/var\((--[\w-]+)\)/g, (_, v) => cs.getPropertyValue(v).trim() || '#888');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${g}</svg>`;
  }
  const ts = (s) => parseISO(s).getTime();

  // ---------- views ----------
  // ---------- weekly calendar ----------
  let calOffset = 0; // weeks from the current week
  function addDays(dISO, n) { const d = parseISO(dISO); d.setDate(d.getDate() + n); return iso(d); }
  function weekStart(dISO) { const d = parseISO(dISO); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); }
  const inWeek = (dISO, wISO) => { const k = daysBetween(wISO, dISO); return k >= 0 && k < 7; };
  function inPlan(startDate, weeks, dISO) {
    if (!startDate) return true;
    const k = daysBetween(startDate, dISO);
    return k >= 0 && (!weeks || k < weeks * 7);
  }
  function plannedItems(wISO) {
    const items = []; const ov = (S.schedule && S.schedule[wISO]) || {};
    const p = S.program;
    p.days.forEach((d) => {
      const def = addDays(wISO, (d.weekday + 6) % 7);
      const startOk = inPlan(p.startDate, p.weeks, def);
      if (!startOk) return;
      const o = ov['L:' + d.id];
      const done = S.sessions.find((x) => x.dayId === d.id && (x.planWeek ? x.planWeek === wISO : inWeek(x.date, wISO)));
      items.push({ key: 'L:' + d.id, kind: 'lift', id: d.id, name: d.name, def, date: o && o !== 'skip' ? o : def, skipped: o === 'skip', week: blockWeek(def), done, wISO, sub: d.exercises.length + ' exercises' });
    });
    const c = S.cardioPlan;
    if (c) c.sessions.forEach((x) => {
      const def = addDays(wISO, (x.weekday + 6) % 7);
      if (!inPlan(c.startDate, c.weeks, def)) return;
      const wk = cardioWeek(def);
      const b = c.benchmark; const bench = !!(b && b.weeks && b.weeks.includes(wk) && x.weekday === 3);
      const o = ov['C:' + x.id];
      const done = S.cardio.find((y) => y.sessionId === x.id && (y.planWeek ? y.planWeek === wISO : inWeek(y.date, wISO)));
      const mins = bench ? 30 : (x.minutesByWeek && x.minutesByWeek[wk - 1]) || x.minutes || 30;
      items.push({ key: 'C:' + x.id, kind: 'cardio', id: x.id, name: bench ? b.name : x.name, def, date: o && o !== 'skip' ? o : def, skipped: o === 'skip', week: wk, done, wISO, benchmark: bench, minutes: mins, settings: bench ? b.protocol : x.settings, notes: bench ? b.interpretation : x.notes, modality: x.modality, sub: mins + ' min' });
    });
    return items;
  }
  function findItem(wISO, key) { return plannedItems(wISO).find((i) => i.key === key); }

  function tileHTML(it, today) {
    const cls = ['tile', it.kind, it.done ? 'done' : '', it.skipped ? 'skipped' : '', !it.done && !it.skipped && it.date < today ? 'missed' : ''].join(' ');
    let sub = it.sub;
    if (it.done && it.kind === 'lift') { const s = it.done; sub = (s.duration ? s.duration + ' min · ' : '') + (() => { const n = s.entries.reduce((a, e) => a + e.sets.length, 0); return n + (n === 1 ? ' set' : ' sets'); })() + (s.prs && s.prs.length ? ' · ' + s.prs.length + ' PR' : ''); }
    if (it.done && it.kind === 'cardio') { const y = it.done; sub = y.minutes + ' min' + (y.avgHr ? ' · ' + y.avgHr + ' bpm' : ''); }
    if (it.skipped) sub = 'Skipped';
    return `<div class="${cls}" data-act="tile" data-key="${it.key}" data-w="${it.wISO}">${it.done ? `<span class="tick-s">${icon('check', 'icon ts')}</span>` : ''}<div class="tn">${esc(it.name)}</div><div class="tsub">${esc(sub)}</div></div>`;
  }

  function viewToday() {
    if (S.active) return viewLogger();
    const today = iso(); let wISO = addDays(weekStart(today), calOffset * 7);
    let items = plannedItems(wISO);
    if (calOffset === 0 && !items.length) {
      const starts = [S.program.startDate, S.cardioPlan && S.cardioPlan.startDate].filter((d) => d && d > today).sort();
      if (starts.length) { calOffset = daysBetween(weekStart(today), weekStart(starts[0])) / 7; wISO = weekStart(starts[0]); items = plannedItems(wISO); }
    }
    const fl = items.find((i) => i.kind === 'lift');
    const wk = fl ? fl.week : blockWeek(addDays(wISO, 6));
    const lw = latest('weight'), lbf = latest('bf');
    const lifts = items.filter((i) => i.kind === 'lift'), cardio = items.filter((i) => i.kind === 'cardio');
    const end = addDays(wISO, 6);
    const ws = parseISO(wISO), we = parseISO(end);
    const range = ws.getDate() + (ws.getMonth() !== we.getMonth() ? ' ' + MONTHS[ws.getMonth()] : '') + '–' + we.getDate() + ' ' + MONTHS[we.getMonth()];
    let h = `<span class="eyebrow">${calOffset === 0 ? fmtDate(today, true) : calOffset > 0 ? 'Ahead' : 'Past week'} · Week ${wk} of ${S.program.weeks || '—'}</span>`;
    const todays = items.filter((i) => i.date === today && !i.skipped);
    const nextUp = items.filter((i) => !i.done && !i.skipped && i.date >= today).sort((a, b) => (a.date < b.date ? -1 : 1))[0];
    if (calOffset !== 0) h += `<h1>${range}</h1>`;
    else if (todays.length && todays.every((i) => i.done)) h += `<h1>Today <em>done.</em></h1>`;
    else if (todays.length) h += `<h1>${esc(todays.find((i) => !i.done).name)} <em>today.</em></h1>`;
    else h += `<h1>Rest <em>day.</em></h1>`;
    h += `<div class="row between weeknav"><button class="btn ghost sm" data-act="cal-prev" aria-label="Previous week">‹</button><span class="num small">${range}${calOffset !== 0 ? ` · <button class="link" data-act="cal-today">This week</button>` : ''}</span><button class="btn ghost sm" data-act="cal-next" aria-label="Next week">›</button></div>`;
    h += `<div class="cal">`;
    for (let k = 0; k < 7; k++) {
      const d = addDays(wISO, k); const dd = parseISO(d);
      const its = items.filter((i) => i.date === d);
      h += `<div class="cal-day ${d === today ? 'today' : ''}" data-day="${d}"><div class="cal-date"><span class="dn">${DAY_NAMES[dd.getDay()]}</span><span class="dd num">${dd.getDate()}</span></div><div class="cal-tiles">${its.map((i) => tileHTML(i, today)).join('') || '<span class="cal-rest">Rest</span>'}</div></div>`;
    }
    h += `</div><p class="small mute" style="margin:8px 0 0">Tap a session to start or log it, even ahead of time. Press and hold to drag it to another day.</p>`;
    const weekNote = S.program.weekNotes && S.program.weekNotes[String(wk)];
    if (weekNote && lifts.length) h += `<div class="card paper small section" style="margin-top:24px"><span class="eyebrow">Lifting · week ${wk}</span>${esc(weekNote)}</div>`;
    const cwk = cardio.length ? cardio[0].week : null;
    const cnote = cwk && S.cardioPlan.weekNotes && S.cardioPlan.weekNotes[String(cwk)];
    if (cnote) h += `<div class="card paper small"><span class="eyebrow">Cardio · week ${cwk}</span>${esc(cnote)}</div>`;
    h += `<div class="stats section" style="margin-bottom:24px">
      <div class="stat"><span class="v">${lifts.filter((i) => i.done).length}/${lifts.length}${cardio.length ? '<span class="mute" style="font-size:15px"> +' + cardio.filter((i) => i.done).length + '/' + cardio.length + '</span>' : ''}</span><span class="l">Lift + cardio</span></div>
      <div class="stat"><span class="v">${lw ? kg(r1(avgWeight(7) || lw.v)) : '—'}</span><span class="l">Weight 7d</span></div>
      <div class="stat"><span class="v">${lbf ? r1(lbf.v) + '%' : '—'}</span><span class="l">Body fat</span></div></div>`;
    if (calOffset === 0 && nextUp && !todays.some((i) => !i.done)) h += `<button class="btn primary block" data-act="tile" data-key="${nextUp.key}" data-w="${nextUp.wISO}" style="margin-bottom:24px">Next: ${esc(nextUp.name)} · ${fmtDate(nextUp.date, true)}</button>`;
    const last = sortedSessions().pop();
    if (last) h += `<div class="section"><span class="eyebrow">Last session</span>${sessionSummary(last)}</div>`;
    if (S.cardioPlan) h += `<div style="text-align:center;margin-top:8px"><button class="link" data-act="log-cardio-any">+ Log an extra cardio session</button></div>`;
    return h;
  }

  function tileSheet(wISO, key) {
    const it = findItem(wISO, key); if (!it) return;
    const today = iso();
    let h = `<span class="eyebrow">${fmtDate(it.date, true)} · ${it.kind === 'lift' ? 'lifting' : it.benchmark ? 'benchmark' : 'Zone 2'} · week ${it.week}${it.date !== it.def ? ' · moved' : ''}</span><h2>${esc(it.name)}</h2>`;
    if (it.kind === 'lift') {
      const d = dayById(it.id);
      h += `<div class="card paper" style="padding:8px 16px">${d.exercises.map((e) => { const t = target(e, it.week); return `<div class="list-item small"><span>${esc(e.name)}</span><span class="num mute">${t.sets}×${t.repMin}–${t.repMax} @${t.rpe}</span></div>`; }).join('')}</div>`;
    } else {
      h += `<p class="small">${it.minutes} min · ${esc(it.settings || '')}</p>${it.notes ? `<p class="small mute">${esc(it.notes)}</p>` : ''}`;
    }
    if (it.done) h += `<button class="btn ghost block" data-act="${it.kind === 'lift' ? 'session' : 'close-sheet'}" data-id="${it.kind === 'lift' ? it.done.id : ''}" style="margin:8px 0">Done ${fmtDate(it.done.date, true)}${it.kind === 'lift' ? ' · view' : ''}</button>`;
    else if (!it.skipped) h += `<button class="btn primary block" data-act="${it.kind === 'lift' ? 'start-item' : 'log-item'}" data-key="${it.key}" data-w="${wISO}" style="margin:8px 0">${it.kind === 'lift' ? 'Start session' : 'Log cardio'}${it.date > today ? ' now (ahead)' : ''}</button>`;
    if (!it.done) {
      h += `<hr class="rule" style="margin:16px 0"><span class="eyebrow">Move to</span><div class="chips" style="flex-wrap:wrap">${[0, 1, 2, 3, 4, 5, 6].map((k) => { const d = addDays(wISO, k); return `<button class="chip ${d === it.date ? 'on' : ''}" data-act="move-pick" data-key="${it.key}" data-w="${wISO}" data-to="${d}">${DAY_NAMES[parseISO(d).getDay()]} ${parseISO(d).getDate()}</button>`; }).join('')}</div>
        <div class="row" style="gap:16px">${it.skipped ? `<button class="link" data-act="skip-item" data-key="${it.key}" data-w="${wISO}" data-un="1">Unskip</button>` : `<button class="link" data-act="skip-item" data-key="${it.key}" data-w="${wISO}" style="color:var(--ink-mute)">Skip this week</button>`}${it.date !== it.def ? `<button class="link" data-act="move-reset" data-key="${it.key}" data-w="${wISO}">Back to ${DAY_NAMES[parseISO(it.def).getDay()]}</button>` : ''}</div>`;
    }
    sheet(h);
  }
  function moveScopeSheet(wISO, key, to) {
    const it = findItem(wISO, key); if (!it || to === it.date) return closeSheet();
    const dn = DAY_NAMES[parseISO(to).getDay()];
    sheet(`<h2>Move ${esc(it.name)} to ${dn}?</h2><p class="small mute">"Every week" changes the plan from this week on. Past weeks keep their days.</p>
      <button class="btn primary block" data-act="move-do" data-key="${key}" data-w="${wISO}" data-to="${to}" data-scope="week" style="margin-bottom:8px">This week only</button>
      <button class="btn ghost block" data-act="move-do" data-key="${key}" data-w="${wISO}" data-to="${to}" data-scope="every" style="margin-bottom:8px">Every week</button>
      <button class="btn ghost block" data-act="close-sheet">Cancel</button>`);
  }
  function setOverride(wISO, key, val) {
    S.schedule = S.schedule || {}; S.schedule[wISO] = S.schedule[wISO] || {};
    if (val == null) delete S.schedule[wISO][key]; else S.schedule[wISO][key] = val;
    if (!Object.keys(S.schedule[wISO]).length) delete S.schedule[wISO];
  }
  function moveItem(wISO, key, to, scope) {
    const it = findItem(wISO, key); if (!it) return;
    if (scope === 'every') {
      const wd = parseISO(to).getDay();
      // freeze earlier weeks that have no override yet, so history stays where it happened
      const obj = it.kind === 'lift' ? dayById(it.id) : S.cardioPlan.sessions.find((x) => x.id === it.id);
      const oldWd = obj.weekday;
      const thisWeekStart = wISO;
      const pastWeeks = new Set();
      [...S.sessions, ...S.cardio].forEach((x) => { const w = weekStart(x.date); if (w < thisWeekStart) pastWeeks.add(w); });
      pastWeeks.forEach((w) => { if (!(S.schedule && S.schedule[w] && S.schedule[w][key])) setOverride(w, key, addDays(w, (oldWd + 6) % 7)); });
      obj.weekday = wd;
      Object.keys(S.schedule || {}).forEach((w) => { if (w >= thisWeekStart && S.schedule[w][key] && S.schedule[w][key] !== 'skip') setOverride(w, key, null); });
    } else {
      setOverride(wISO, key, to === it.def ? null : to);
    }
    save(); closeSheet(); render(); toast(it.name + ' moved to ' + DAY_NAMES[parseISO(to).getDay()] + (scope === 'every' ? ' every week' : ''));
  }

  // drag to move: press and hold a tile, then drag onto another day
  let drag = null;
  function onPointerDown(ev) {
    const t = ev.target.closest('.tile'); if (!t || S.active) return;
    if (t.classList.contains('done')) return;
    const st = { el: t, x: ev.clientX, y: ev.clientY, id: ev.pointerId, armed: false, ghost: null, over: null };
    st.timer = setTimeout(() => {
      st.armed = true; buzz(20);
      const r = t.getBoundingClientRect();
      const g = t.cloneNode(true); g.classList.add('ghost'); g.style.width = r.width + 'px'; g.style.left = r.left + 'px'; g.style.top = r.top + 'px';
      st.dx = st.x - r.left; st.dy = st.y - r.top; document.body.appendChild(g); st.ghost = g; t.classList.add('lifted');
    }, 350);
    drag = st;
  }
  function onPointerMove(ev) {
    if (!drag) return;
    if (!drag.armed) { if (Math.abs(ev.clientX - drag.x) > 8 || Math.abs(ev.clientY - drag.y) > 8) { clearTimeout(drag.timer); drag = null; } return; }
    ev.preventDefault();
    drag.ghost.style.left = ev.clientX - drag.dx + 'px'; drag.ghost.style.top = ev.clientY - drag.dy + 'px';
    drag.ghost.style.display = 'none'; const under = document.elementFromPoint(ev.clientX, ev.clientY); drag.ghost.style.display = '';
    const day = under && under.closest('[data-day]');
    if (drag.over && drag.over !== day) drag.over.classList.remove('drop');
    if (day) day.classList.add('drop'); drag.over = day;
    // auto-scroll near edges
    if (ev.clientY < 80) window.scrollBy(0, -8); else if (ev.clientY > window.innerHeight - 140) window.scrollBy(0, 8);
  }
  function onPointerUp() {
    if (!drag) return;
    clearTimeout(drag.timer);
    const st = drag; drag = null;
    if (!st.armed) return;
    suppressClick = true; setTimeout(() => { suppressClick = false; }, 400);
    if (st.ghost) st.ghost.remove(); st.el.classList.remove('lifted');
    if (st.over) st.over.classList.remove('drop');
    if (st.over && st.over.dataset.day) moveScopeSheet(st.el.dataset.w, st.el.dataset.key, st.over.dataset.day);
  }
  let suppressClick = false;
  document.addEventListener('pointerdown', onPointerDown);
  document.addEventListener('pointermove', onPointerMove, { passive: false });
  document.addEventListener('pointerup', onPointerUp);
  document.addEventListener('pointercancel', onPointerUp);
  document.addEventListener('touchmove', (ev) => { if (drag && drag.armed) ev.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', (ev) => { if (ev.target.closest('.tile')) ev.preventDefault(); });

  function sessionSummary(s) {
    const sets = s.entries.reduce((a, e) => a + e.sets.filter((x) => x.done).length, 0);
    const vol = s.entries.reduce((a, e) => a + e.sets.reduce((b, x) => b + (x.done ? (num(x.w) || 0) * (num(x.r) || 0) : 0), 0), 0);
    return `<div class="card" data-act="session" data-id="${s.id}" style="cursor:pointer"><div class="card-head"><h3>${esc(s.dayName)}</h3><span class="num small mute">${fmtDate(s.date, true)}</span></div>
      <div class="num small mute">${sets} set${sets === 1 ? '' : 's'} · ${Math.round(vol).toLocaleString()} kg volume${s.duration ? ' · ' + s.duration + ' min' : ''}${s.prs && s.prs.length ? ' · ' + s.prs.length + ' PR' : ''}</div></div>`;
  }

  function startSession(dayId, week, planWeek) {
    const d = dayById(dayId); const date = iso(); const wk = week || blockWeek(date);
    S.active = {
      id: uid(), date, dayId, dayName: d.name, week: wk, planWeek: planWeek || weekStart(date), startedAt: Date.now(),
      entries: d.exercises.map((e) => {
        const t = target(e, wk); const cue = progression(e.name, t, null, wk);
        const last = lastPerf(e.name);
        return {
          name: e.name, notes: e.notes || '', target: t,
          sets: Array.from({ length: t.sets }, (_, i) => ({ w: cue.weight != null ? kg(cue.weight) : '', r: '', rpe: '', done: false, prev: last && last.sets[i] ? last.sets[i] : null }))
        };
      })
    };
    save(); render(); window.scrollTo(0, 0);
  }

  function viewLogger() {
    const a = S.active; const mins = Math.round((Date.now() - a.startedAt) / 60000);
    let h = `<span class="eyebrow">Week ${a.week} · ${mins} min in</span><h1>${esc(a.dayName)}</h1>`;
    if (S.program.progression) h += `<details class="card paper small" style="margin-top:8px"><summary class="eyebrow" style="margin:0;cursor:pointer">How to progress</summary><p style="margin:8px 0 0">${esc(S.program.progression)}</p></details>`;
    h += timerPresets();
    const wn = S.program.weekNotes && S.program.weekNotes[String(a.week)];
    if (wn) h += `<p class="lede small">${esc(wn)}</p>`;
    a.entries.forEach((e, ei) => {
      const t = e.target; const cue = progression(e.name, t, a.id, a.week);
      h += `<div class="ex-card" id="ex-${ei}"><div class="row between"><h3>${esc(e.name)}</h3><button class="link" data-act="ex-menu" data-ei="${ei}">Edit</button></div>
        <div class="ex-meta">${t.sets} × ${t.repMin}–${t.repMax} @ RPE ${t.rpe} · rest ${fmtRest(t.rest)}</div>`;
      if (e.notes) h += `<div class="ex-note">${esc(e.notes)}</div>`;
      h += `<div class="cue ${cue.kind === 'up' ? '' : 'hold'}">${esc(cue.text)}</div>`;
      h += `<div class="set-head"><span>#</span><span>kg</span><span>reps</span><span>RPE</span><span></span></div>`;
      e.sets.forEach((s, si) => {
        h += `<div class="set-row ${s.done ? 'done' : ''}">
          <span class="idx">${si + 1}</span>
          <input inputmode="decimal" type="number" step="0.25" value="${esc(s.w)}" data-f="w" data-ei="${ei}" data-si="${si}" placeholder="kg">
          <input inputmode="numeric" type="number" step="1" value="${esc(s.r)}" data-f="r" data-ei="${ei}" data-si="${si}" placeholder="${t.repMin}–${t.repMax}">
          <input inputmode="decimal" type="number" step="0.5" value="${esc(s.rpe)}" data-f="rpe" data-ei="${ei}" data-si="${si}" placeholder="${t.rpe}">
          <button class="tick" data-act="tick" data-ei="${ei}" data-si="${si}" aria-label="Done">${icon('check')}</button></div>`;
        if (s.prev) h += `<div class="set-row" style="margin-top:-6px"><span></span><span class="prev">last: ${kg(num(s.prev.w))} × ${s.prev.r}${s.prev.rpe ? ' @' + s.prev.rpe : ''}</span></div>`;
      });
      h += `<div class="row" style="gap:16px;margin-top:4px"><button class="link" data-act="add-set" data-ei="${ei}">+ Add set</button>${e.sets.length > 1 ? `<button class="link" data-act="del-set" data-ei="${ei}" style="color:var(--ink-mute)">− Remove set</button>` : ''}</div></div>`;
    });
    h += `<button class="btn ghost block" data-act="add-ex" style="margin-bottom:24px">${icon('plus')} Add exercise</button>`;
    h += `<button class="btn primary block" data-act="finish">Finish session</button>`;
    h += `<div style="text-align:center;margin-top:16px"><button class="link" data-act="discard" style="color:var(--danger)">Discard session</button></div>`;
    return h;
  }

  function finishSession() {
    const a = S.active;
    const prs = [];
    a.entries.forEach((e) => {
      const prev = bestE1rm(e.name);
      let best = 0; e.sets.forEach((x) => { if (x.done) best = Math.max(best, e1rm(num(x.w), num(x.r))); });
      if (best > prev && prev > 0) prs.push({ name: e.name, e1rm: r1(best), prev: r1(prev) });
    });
    const sess = {
      id: a.id, date: a.date, dayId: a.dayId, dayName: a.dayName, week: a.week, planWeek: a.planWeek, startedAt: a.startedAt,
      duration: Math.round((Date.now() - a.startedAt) / 60000), prs,
      entries: a.entries.map((e) => ({ name: e.name, target: e.target, sets: e.sets.filter((s) => s.done).map((s) => ({ w: s.w, r: s.r, rpe: s.rpe, done: true })) })).filter((e) => e.sets.length)
    };
    S.sessions.push(sess); S.active = null; stopTimer(); save();
    if (pendingBundle) setTimeout(() => checkUpdate(false), 4000);
    tab = 'today'; render();
    sheet(`<span class="eyebrow">Logged</span><h2>${esc(sess.dayName)} — ${sess.duration} min</h2>
      ${prs.length ? '<p>New estimated 1RM:</p>' + prs.map((p) => `<div class="list-item"><span>${esc(p.name)}</span><span class="num">${p.prev} → <b>${p.e1rm}</b></span></div>`).join('') : '<p class="mute">No new PRs this time. Consistency is what moves the line.</p>'}
      <button class="btn primary block" data-act="close-sheet" style="margin-top:24px">Done</button>`);
  }

  function viewHistory() {
    const names = allExerciseNames().filter((n) => exerciseSeries(n).length);
    let h = `<span class="eyebrow">Progress</span><h1>History</h1><p class="lede">Estimated 1RM per session (Epley). Teal dots are PRs.</p>`;
    if (!names.length) return h + `<div class="empty">Log a session and your progress shows here.</div>` + viewCardioHistory();
    if (!histEx || !names.includes(histEx)) histEx = names[0];
    h += `<div class="chips">${names.map((n) => `<button class="chip ${n === histEx ? 'on' : ''}" data-act="hist-ex" data-name="${esc(n)}">${esc(n)}</button>`).join('')}</div>`;
    const ser = exerciseSeries(histEx);
    let run = 0; const pts = ser.map((p) => { const pr = p.e1rm > run; run = Math.max(run, p.e1rm); return { x: ts(p.date), y: r1(p.e1rm), pr }; });
    const best = Math.max(...ser.map((p) => p.e1rm)); const first = ser[0].e1rm;
    h += `<div class="card"><div class="stats" style="margin-bottom:12px"><div class="stat"><span class="v">${r1(best)}</span><span class="l">Best e1RM</span></div>
      <div class="stat"><span class="v">${best > first ? '+' : ''}${r1(best - first)}</span><span class="l">Since start</span></div>
      <div class="stat"><span class="v">${ser.length}</span><span class="l">Sessions</span></div></div>
      ${lineChart([{ points: pts, color: 'var(--ink)' }])}</div>`;
    h += `<div class="card paper">${ser.slice().reverse().slice(0, 12).map((p) => `<div class="list-item small"><span class="num">${fmtDate(p.date)}</span><span class="num">${kg(p.top.w)} × ${p.top.r}${p.top.rpe ? ' @' + p.top.rpe : ''}</span><span class="num mute">e1RM ${r1(p.e1rm)}</span></div>`).join('')}</div>`;
    h += `<div class="section"><span class="eyebrow">Sessions</span>${sortedSessions().reverse().slice(0, 30).map(sessionSummary).join('')}</div>`;
    h += viewCardioHistory();
    return h;
  }

  function viewCardioHistory() {
    if (!S.cardio.length) return '';
    const cs = S.cardio.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
    const bench = cs.filter((x) => x.benchmark && x.avgHr);
    let h = `<div class="section"><span class="eyebrow">Cardio · minutes per week</span><div class="card">`;
    const mon = new Date(); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
    const wks = [];
    for (let k = 7; k >= 0; k--) { const st = new Date(mon); st.setDate(st.getDate() - 7 * k); const s0 = iso(st); wks.push(cs.filter((x) => { const d = daysBetween(s0, x.date); return d >= 0 && d < 7; }).reduce((a, x) => a + (num(x.minutes) || 0), 0)); }
    const mx = Math.max(60, ...wks);
    h += `<div class="row" style="align-items:flex-end;height:90px;gap:6px">${wks.map((m) => `<div class="grow" style="display:flex;flex-direction:column;align-items:center;gap:4px"><div style="width:100%;height:${(m / mx) * 62 + 2}px;background:var(--teal-deep);border-radius:2px"></div><span class="num" style="font-size:10px;color:var(--ink-mute)">${m}</span></div>`).join('')}</div></div>`;
    if (bench.length) h += `<div class="card"><span class="eyebrow">Climb test · avg HR (lower is fitter)</span>${lineChart([{ points: bench.map((b) => ({ x: ts(b.date), y: num(b.avgHr) })), color: 'var(--ink)' }])}</div>`;
    h += `<div class="card paper">${cs.slice().reverse().slice(0, 20).map((x) => `<div class="list-item small"><span class="num">${fmtDate(x.date, true)}</span><span class="grow">${esc(x.name)}</span><span class="num mute">${x.minutes}′${vertOf(x) ? ' · ' + vertOf(x) + 'm' : ''}${x.avgHr ? ' · ' + x.avgHr : ''}</span><button class="link" data-act="del-cardio" data-id="${x.id}" style="color:var(--ink-mute)">${icon('x')}</button></div>`).join('')}</div></div>`;
    return h;
  }

  function showSession(id) {
    const s = S.sessions.find((x) => x.id === id); if (!s) return;
    sheet(`<span class="eyebrow">${fmtDate(s.date, true)} · Week ${s.week || '—'}</span><h2>${esc(s.dayName)}</h2>
      ${s.entries.map((e) => `<div style="margin-bottom:12px"><h3 style="font-size:15px">${esc(e.name)}</h3><div class="num small mute">${e.sets.map((x) => `${kg(num(x.w))}×${x.r}${x.rpe ? '@' + x.rpe : ''}`).join('  ·  ')}</div></div>`).join('')}
      <div class="row" style="margin-top:24px"><button class="btn ghost grow" data-act="close-sheet">Close</button><button class="btn danger" data-act="del-session" data-id="${s.id}">Delete</button></div>`);
  }

  function viewBody() {
    const lw = latest('weight'), lbf = latest('bf'), rate = weeklyRate();
    let h = `<span class="eyebrow">Body composition</span><h1>Body</h1><p class="lede">Weigh in 3–7 mornings a week after the bathroom, before food. Waist at the navel, relaxed. The 7-day average is the number that matters.</p>`;
    h += `<div class="stats" style="margin-bottom:24px"><div class="stat"><span class="v">${lw ? kg(r1(avgWeight(7) || lw.v)) : '—'}</span><span class="l">7d avg kg</span></div>
      <div class="stat"><span class="v">${rate == null ? '—' : (rate > 0 ? '+' : '') + r1(rate)}</span><span class="l">kg / week</span></div>
      <div class="stat"><span class="v">${lbf ? r1(lbf.v) + '%' : '—'}</span><span class="l">Body fat</span></div></div>`;
    h += `<button class="btn primary block" data-act="add-body" style="margin-bottom:24px">${icon('plus')} Log weigh-in</button>`;
    const sb = sortedBody();
    const wPts = sb.filter((b) => num(b.weight) != null).map((b) => ({ x: ts(b.date), y: num(b.weight) }));
    const avgPts = wPts.map((p) => ({ x: p.x, y: r1(avgWeight(7, iso(new Date(p.x)))) }));
    h += `<div class="card"><span class="eyebrow">Weight · 7-day average in teal</span>${lineChart([{ points: wPts, color: 'var(--chart-faint)', width: 1 }, { points: avgPts, color: 'var(--teal-deep)', dots: false, width: 2.5 }])}</div>`;
    const bfPts = sb.filter((b) => bfOf(b) != null).map((b) => ({ x: ts(b.date), y: r1(bfOf(b)) }));
    h += `<div class="card"><span class="eyebrow">Body fat %</span>${lineChart([{ points: bfPts, color: 'var(--ink)' }], { goal: { y: S.goals.bfTarget, x: ts(S.goals.targetDate), label: 'Goal ' + S.goals.bfTarget + '%' } })}</div>`;
    h += `<div class="section"><span class="eyebrow">Entries</span><div class="card paper">${sb.slice().reverse().slice(0, 40).map((b) => `<div class="list-item small"><span class="num">${fmtDate(b.date, true)}</span><span class="num">${b.weight ? kg(num(b.weight)) + ' kg' : ''}${b.waist ? ' · ' + b.waist + ' cm' : ''}${bfOf(b) != null ? ' · ' + r1(bfOf(b)) + '%' : ''}</span><button class="link" data-act="del-body" data-id="${b.id}" style="color:var(--ink-mute)">${icon('x', 'icon')}</button></div>`).join('') || '<div class="empty small">No entries yet.</div>'}</div></div>`;
    return h;
  }

  function addBodySheet() {
    const last = sortedBody().pop() || {};
    sheet(`<span class="eyebrow">Weigh-in</span><h2>Log today</h2>
      <label class="field"><span>Date</span><input type="date" id="b-date" value="${iso()}"></label>
      <div class="grid2"><label class="field"><span>Weight kg</span><input type="number" inputmode="decimal" step="0.1" id="b-w" placeholder="${last.weight || ''}"></label>
      <label class="field"><span>Waist cm</span><input type="number" inputmode="decimal" step="0.5" id="b-waist" placeholder="${last.waist || 'optional'}"></label></div>
      <div class="grid2"><label class="field"><span>Neck cm</span><input type="number" inputmode="decimal" step="0.5" id="b-neck" placeholder="${last.neck || 'optional'}"></label>
      <label class="field"><span>Body fat % (DEXA etc)</span><input type="number" inputmode="decimal" step="0.1" id="b-bf" placeholder="optional"></label></div>
      <p class="small mute">Waist plus neck gives a US Navy body-fat estimate (about ±3–4% vs DEXA, but good for trend). A measured value overrides it.</p>
      <div class="row" style="margin-top:16px"><button class="btn ghost grow" data-act="close-sheet">Cancel</button><button class="btn primary grow" data-act="save-body">Save</button></div>`);
  }

  // ---------- trip readiness ----------
  const DEFAULT_TRIPS = [
    { id: 'dolo', name: 'Dolomites', date: '2027-07-10', need: 'Day hikes of 800–1,200 m up and down, often back to back.' },
    { id: 'uganda', name: 'Uganda · Bwindi gorilla trek', date: '2027-09-05', need: '1–6 h of steep, muddy trail at 1,200–2,600 m.' },
    { id: 'chalten', name: 'Patagonia · Laguna de los Tres', date: '2027-11-08', need: '20–24 km return with 750–1,000 m, the last 400 m in the final kilometre.' },
    { id: 'peru', name: 'Peru · Sacred Valley and Cusco', date: '2027-11-18', need: 'Walking days at 2,900–3,400 m.' }
  ];
  // Weekly targets per cardio phase (time on feet in minutes, vertical metres). Set by the coach as working targets.
  const PHASE_TARGETS = { 'Aerobic base': { tof: [105, 170], vert: [900, 1600] }, 'Build': { tof: [170, 210], vert: [1600, 2500] }, 'Hike-specific': { tof: [210, 300], vert: [2500, 4000] }, 'Taper and Dolomites': { tof: [120, 180], vert: [1500, 2500] }, 'Maintain for Uganda': { tof: [180, 240], vert: [2000, 3000] }, 'Patagonia and Peru build': { tof: [240, 330], vert: [3000, 4000] } };
  function phaseFor(dISO) { const ph = (S.cardioPlan && S.cardioPlan.phases) || []; return ph.find((x) => dISO >= x.from && dISO <= x.to) || null; }
  function phaseTarget(dISO) {
    const ph = phaseFor(dISO); if (!ph) return null;
    const t = PHASE_TARGETS[ph.name]; if (!t) return null;
    const k = Math.max(0, Math.min(1, daysBetween(ph.from, dISO) / Math.max(7, daysBetween(ph.from, ph.to))));
    let tof = Math.round(t.tof[0] + (t.tof[1] - t.tof[0]) * k), vert = Math.round(t.vert[0] + (t.vert[1] - t.vert[0]) * k);
    // phase 1: use the plan's own minutes for that week
    if (ph.name === 'Aerobic base' && S.cardioPlan) { const wk = cardioWeek(dISO); const m = S.cardioPlan.sessions.reduce((a, x) => a + ((x.minutesByWeek && x.minutesByWeek[wk - 1]) || 0), 0); if (m) tof = m; }
    return { phase: ph.name, tof, vert };
  }
  function weekTotals(wISO) {
    const xs = S.cardio.filter((x) => inWeek(x.date, wISO));
    return { tof: xs.reduce((a, x) => a + (num(x.minutes) || 0), 0), vert: xs.reduce((a, x) => a + (vertOf(x) || 0), 0), n: xs.length };
  }
  function viewReadiness() {
    const trips = S.trips || DEFAULT_TRIPS; const today = iso();
    let h = `<div class="section"><div class="row between"><span class="eyebrow">Trip readiness</span><button class="link" data-act="edit-trips">Edit dates</button></div>`;
    h += `<div class="trips">${trips.map((t) => { const d = daysBetween(today, t.date); return `<div class="card trip"><div class="card-head"><h3>${esc(t.name)}</h3><span class="tag ${d < 0 ? 'ghost' : ''}">${d < 0 ? 'Done' : d < 14 ? d + ' days' : Math.round(d / 7) + ' wks'}</span></div><div class="num small mute">${fmtDate(t.date)} ${t.date.slice(0, 4)}${t.approx !== false && !t.set ? ' · approx' : ''}</div><p class="small" style="margin:6px 0 0">${esc(t.need)}</p></div>`; }).join('')}</div>`;
    const cur = weekStart(today); const tgt = phaseTarget(today); const tot = weekTotals(cur);
    if (tgt) {
      h += `<div class="card"><span class="eyebrow">This week · ${esc(tgt.phase)}</span>
        <div class="row between small"><span>Time on feet</span><span class="num">${tot.tof} / ${tgt.tof} min</span></div><div class="bar"><i style="width:${Math.min(100, (tot.tof / tgt.tof) * 100)}%"></i></div>
        <div class="row between small" style="margin-top:12px"><span>Vertical metres</span><span class="num">${tot.vert} / ${tgt.vert} m</span></div><div class="bar"><i style="width:${Math.min(100, (tot.vert / tgt.vert) * 100)}%"></i></div></div>`;
    }
    // last 10 weeks: vert bars vs target, time on feet
    const weeks = []; for (let k = 9; k >= 0; k--) { const w = addDays(cur, -7 * k); const t = phaseTarget(addDays(w, 3)); weeks.push(Object.assign({ w, t }, weekTotals(w))); }
    if (S.cardio.length) {
      const mx = Math.max(500, ...weeks.map((x) => Math.max(x.vert, x.t ? x.t.vert : 0)));
      h += `<div class="card"><span class="eyebrow">Vertical metres per week · line = phase target</span><div class="row" style="align-items:flex-end;height:110px;gap:6px">${weeks.map((x) => `<div class="grow" style="display:flex;flex-direction:column;align-items:center;gap:4px;position:relative;height:100%;justify-content:flex-end">${x.t ? `<div style="position:absolute;left:0;right:0;bottom:${(x.t.vert / mx) * 80 + 18}px;border-top:2px solid var(--ink)"></div>` : ''}<div style="width:100%;height:${(x.vert / mx) * 80 + 2}px;background:var(--teal-deep);border-radius:2px"></div><span class="num" style="font-size:10px;color:var(--ink-mute)">${x.vert >= 1000 ? r1(x.vert / 1000) + 'k' : x.vert}</span></div>`).join('')}</div>
        <div class="row between num small mute" style="margin-top:8px"><span>Time on feet: ${weeks.slice(-4).map((x) => x.tof).join(' · ')} min (last 4 wks)</span></div></div>`;
    }
    const bench = S.cardio.filter((x) => x.benchmark && x.avgHr).sort((a, b) => (a.date < b.date ? -1 : 1));
    if (bench.length) h += `<div class="card"><span class="eyebrow">Climb test avg HR · lower is fitter</span>${lineChart([{ points: bench.map((b) => ({ x: ts(b.date), y: num(b.avgHr) })), color: 'var(--ink)' }])}</div>`;
    else h += `<p class="small mute">The climb test in cardio weeks 3 and 6 adds your aerobic trend here.</p>`;
    return h + `</div>`;
  }
  function editTripsSheet() {
    const trips = S.trips || DEFAULT_TRIPS;
    sheet(`<span class="eyebrow">Trips</span><h2>Trip dates</h2>${trips.map((t, i) => `<label class="field"><span>${esc(t.name)}</span><input type="date" data-trip="${i}" value="${t.date}"></label>`).join('')}
      <button class="btn primary block" data-act="close-sheet" style="margin-top:8px">Done</button>`, render);
  }

  function viewGoals() {
    const g = S.goals; const lbf = latest('bf'); const lw = latest('weight');
    let h = `<span class="eyebrow">Targets</span><h1>Goals</h1>`;
    const cur = lbf ? lbf.v : g.startBf;
    const pct = Math.max(0, Math.min(1, (g.startBf - cur) / (g.startBf - g.bfTarget || 1)));
    const weeksLeft = Math.max(0, daysBetween(iso(), g.targetDate) / 7);
    h += `<div class="card"><div class="card-head"><h3>Body fat ${g.bfTarget}%</h3><span class="tag">${fmtDate(g.targetDate)} ${g.targetDate.slice(0, 4)}</span></div>
      <div class="num small mute">Start ${g.startBf}% · now ${r1(cur)}% · ${Math.round(weeksLeft)} weeks left</div><div class="bar"><i style="width:${pct * 100}%"></i></div>`;
    if (lw && lbf) {
      const w = avgWeight(7) || lw.v, lean = w * (1 - lbf.v / 100), goalW = lean / (1 - g.bfTarget / 100), toLose = w - goalW;
      const need = weeksLeft > 0 ? toLose / weeksLeft : null;
      h += `<p class="small" style="margin-top:12px">At constant lean mass (${r1(lean)} kg), ${g.bfTarget}% is about <b>${r1(goalW)} kg</b>. That is ${r1(toLose)} kg of fat to lose${need != null ? `, or <b>${r1(need)} kg/week</b> from here` : ''}. Any muscle gained lowers the scale target you need to hit.</p>`;
    } else h += `<p class="small mute" style="margin-top:12px">Log weight and waist plus neck (or a measured body-fat %) to see the target scale weight and the weekly rate needed.</p>`;
    h += `</div>`;

    h += `<div class="section"><div class="row between"><span class="eyebrow">Lift targets</span><button class="link" data-act="add-goal">+ Add</button></div>`;
    if (!g.lifts.length) h += `<div class="empty small">No lift targets yet. Add one, for example bench 80 kg × 5.</div>`;
    g.lifts.forEach((l, i) => {
      const goal = e1rm(l.weight, l.reps), best = bestE1rm(l.name); const p = Math.min(1, best / goal);
      h += `<div class="card"><div class="card-head"><h3>${esc(l.name)}</h3><span class="num">${kg(l.weight)} × ${l.reps}</span></div>
        <div class="num small mute">Best e1RM ${r1(best) || '—'} of ${r1(goal)} needed${best >= goal ? ' · reached' : ''}</div><div class="bar"><i style="width:${p * 100}%"></i></div>
        <div style="text-align:right;margin-top:8px"><button class="link" data-act="del-goal" data-i="${i}" style="color:var(--ink-mute)">Remove</button></div></div>`;
    });
    h += `</div>`;

    // adherence: last 8 weeks
    const weeks = []; const mon = new Date(); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
    for (let k = 7; k >= 0; k--) { const st = new Date(mon); st.setDate(st.getDate() - 7 * k); const s0 = iso(st); const n = S.sessions.filter((s) => { const d = daysBetween(s0, s.date); return d >= 0 && d < 7; }).length; const c = S.cardio.filter((s) => { const d = daysBetween(s0, s.date); return d >= 0 && d < 7; }).length; weeks.push({ s0, n, c }); }
    const per = S.program.days.length || 3;
    h += `<div class="section"><span class="eyebrow">Sessions per week · last 8 weeks</span><div class="card"><div class="row" style="align-items:flex-end;height:80px;gap:6px">${weeks.map((w) => `<div class="grow" style="display:flex;flex-direction:column;align-items:center;gap:4px"><div style="width:100%;height:${Math.min(1, w.n / per) * 56 + 2}px;background:${w.n >= per ? 'var(--teal-deep)' : 'var(--chart-faint)'};border-radius:2px"></div><span class="num" style="font-size:10px;color:var(--ink-mute)">${w.n}${S.cardioPlan ? '+' + w.c : ''}</span></div>`).join('')}</div>${S.cardioPlan ? '<p class="num small mute" style="margin:8px 0 0">Lifting + cardio sessions</p>' : ''}</div></div>`;
    h += viewReadiness();
    return h;
  }

  function addGoalSheet() {
    sheet(`<span class="eyebrow">Lift target</span><h2>Add a goal</h2>
      <label class="field"><span>Exercise</span><select id="g-name">${allExerciseNames().map((n) => `<option>${esc(n)}</option>`).join('')}</select></label>
      <div class="grid2"><label class="field"><span>Weight kg</span><input type="number" inputmode="decimal" id="g-w"></label><label class="field"><span>Reps</span><input type="number" inputmode="numeric" id="g-r" value="5"></label></div>
      <div class="row" style="margin-top:16px"><button class="btn ghost grow" data-act="close-sheet">Cancel</button><button class="btn primary grow" data-act="save-goal">Save</button></div>`);
  }

  function viewSettings() {
    const g = S.goals, p = S.program;
    let h = `<span class="eyebrow">Setup</span><h1>Settings</h1>`;
    h += `<div class="card"><span class="eyebrow">Program</span><h3>${esc(p.name)}</h3><p class="small mute" style="margin:4px 0 12px">Starts ${p.startDate ? fmtDate(p.startDate) + ' ' + p.startDate.slice(0, 4) : '—'} · ${p.weeks || '—'} weeks · ${p.days.length} days</p>
      <div class="row wrap"><button class="btn ghost sm" data-act="edit-program">Edit exercises</button><button class="btn ghost sm" data-act="import-program">Import program file</button></div>
      ${S.cardioPlan ? `<hr class="rule" style="margin:16px 0"><span class="eyebrow">Cardio</span><h3>${esc(S.cardioPlan.name)}</h3><p class="small mute" style="margin:4px 0 0">${S.cardioPlan.sessions.map((x) => DAY_NAMES[x.weekday] + ' ' + esc(x.name)).join(' · ')}</p>` : ''}</div>`;
    h += `<div class="card"><span class="eyebrow">Profile and goal</span>
      <div class="grid2"><label class="field"><span>Height cm</span><input type="number" data-set="profile.height" value="${S.profile.height}"></label>
      <label class="field"><span>Goal body fat %</span><input type="number" step="0.5" data-set="goals.bfTarget" value="${g.bfTarget}"></label></div>
      <div class="grid2"><label class="field"><span>Start body fat %</span><input type="number" step="0.5" data-set="goals.startBf" value="${g.startBf}"></label>
      <label class="field"><span>Target date</span><input type="date" data-set="goals.targetDate" value="${g.targetDate}"></label></div>
      <label class="field"><span>Block start date (week 1)</span><input type="date" data-set="program.startDate" value="${p.startDate || ''}"></label></div>`;
    const th = S.settings.theme || 'system';
    h += `<div class="card"><span class="eyebrow">Appearance</span><div class="seg">${['system', 'light', 'dark'].map((t) => `<button class="${t === th ? 'on' : ''}" data-act="theme" data-t="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div><p class="small mute" style="margin:8px 0 0">System follows your phone's dark mode setting.</p></div>`;
    h += `<div class="card"><span class="eyebrow">Your data</span><p class="small">Everything lives on this phone. Export a backup after big sessions, and before changing phones or reinstalling.</p>
      <div class="row wrap"><button class="btn primary sm" data-act="export">Export backup</button><button class="btn ghost sm" data-act="import">Restore backup</button></div>
      <p class="num small mute" style="margin-top:12px">${S.sessions.length} sessions · ${S.body.length} weigh-ins</p>
      <hr class="rule" style="margin:16px 0"><span class="eyebrow">Auto-backup · weekly</span>
      <p class="small" style="margin-bottom:12px">${S.settings.lastAutoBackup ? 'Last: ' + fmtDate(S.settings.lastAutoBackup.date, true) + ' · ' + (S.settings.lastAutoBackup.dir === 'DOCUMENTS' ? 'Documents/' : S.settings.lastAutoBackup.dir === 'EXTERNAL' ? 'Android/data/com.honne.lift/files/' : 'internal storage (lost on uninstall) ') + AUTO_DIR : 'No auto-backup yet.'} The newest 8 are kept. Restore picks any of them.${S.settings.lastAutoBackupError ? '<br><span style="color:var(--danger)">' + esc(S.settings.lastAutoBackupError) + '</span>' : ''}</p>
      <button class="btn ghost sm" data-act="backup-now">Back up now</button></div>`;
    h += `<div style="text-align:center;margin-top:24px"><button class="link" data-act="wipe" style="color:var(--danger)">Erase all data</button></div>`;
    h += `<div class="card" style="margin-top:24px"><span class="eyebrow">Updates</span><p class="small" style="margin-bottom:12px">The app checks for updates each time it opens and installs them on the next launch.${updateNote ? '<br><span class="mute">' + esc(updateNote) + '</span>' : ''}</p><div class="row wrap"><button class="btn ghost sm" data-act="check-update">Check now</button>${pendingBundle ? '<button class="btn primary sm" data-act="apply-update">Apply ' + esc(pendingBundle.version) + ' now</button>' : ''}</div></div>`;
    h += `<p class="num small mute" style="text-align:center;margin-top:24px">HONNE Lift v${window.APP_VERSION || '1.0'} · native ${window.NATIVE_VERSION || 1}</p>`;
    return h;
  }

  function editProgramSheet(dayIdx = 0) {
    const d = S.program.days[dayIdx];
    sheet(`<span class="eyebrow">Edit program</span><div class="chips">${S.program.days.map((x, i) => `<button class="chip ${i === dayIdx ? 'on' : ''}" data-act="edit-day" data-i="${i}">${esc(x.name)}</button>`).join('')}</div>
      <div class="grid2"><label class="field"><span>Day name</span><input type="text" data-pe="day.name" data-d="${dayIdx}" value="${esc(d.name)}"></label>
      <label class="field"><span>Weekday</span><select data-pe="day.weekday" data-d="${dayIdx}">${DAY_NAMES.map((n, i) => `<option value="${i}" ${d.weekday === i ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
      ${d.exercises.map((e, ei) => `<div class="card"><label class="field"><span>Exercise</span><input type="text" data-pe="name" data-d="${dayIdx}" data-e="${ei}" value="${esc(e.name)}"></label>
        <div class="grid3"><label class="field"><span>Sets</span><input type="number" data-pe="sets" data-d="${dayIdx}" data-e="${ei}" value="${e.sets}"></label>
        <label class="field"><span>Reps min</span><input type="number" data-pe="repMin" data-d="${dayIdx}" data-e="${ei}" value="${e.repMin}"></label>
        <label class="field"><span>Reps max</span><input type="number" data-pe="repMax" data-d="${dayIdx}" data-e="${ei}" value="${e.repMax}"></label>
        <label class="field"><span>RPE</span><input type="number" step="0.5" data-pe="rpe" data-d="${dayIdx}" data-e="${ei}" value="${e.rpe}"></label>
        <label class="field"><span>Rest s</span><input type="number" step="15" data-pe="rest" data-d="${dayIdx}" data-e="${ei}" value="${e.rest}"></label>
        <label class="field"><span>+kg</span><input type="number" step="0.25" data-pe="increment" data-d="${dayIdx}" data-e="${ei}" value="${e.increment}"></label></div>
        <div class="row between"><div class="row">${ei > 0 ? `<button class="link" data-act="pe-up" data-d="${dayIdx}" data-e="${ei}">Move up</button>` : ''}</div><button class="link" data-act="pe-del" data-d="${dayIdx}" data-e="${ei}" style="color:var(--danger)">Remove</button></div></div>`).join('')}
      <button class="btn ghost block" data-act="pe-add" data-d="${dayIdx}">${icon('plus')} Add exercise</button>
      <p class="small mute" style="margin-top:12px">Per-week RPE and set overrides from an imported program are kept for exercises you do not rename. Changes apply from the next session you start.</p>
      <button class="btn primary block" data-act="close-sheet" style="margin-top:16px">Done</button>`);
  }

  // ---------- sheet ----------
  let sheetOnClose = null;
  function sheet(html, onClose) {
    closeSheet(true);
    const bg = document.createElement('div'); bg.className = 'sheet-bg'; bg.id = 'sheet';
    bg.innerHTML = `<div class="sheet">${html}</div>`;
    bg.addEventListener('click', (e) => { if (e.target === bg) closeSheet(); });
    document.body.appendChild(bg); sheetOnClose = onClose || null;
  }
  function closeSheet(silent) {
    const s = $('#sheet'); if (s) s.remove();
    if (!silent && sheetOnClose) { const f = sheetOnClose; sheetOnClose = null; f(); }
  }

  // ---------- timer ----------
  function startTimer(sec, label) {
    timer = { end: Date.now() + sec * 1000, total: sec, label: label || 'Rest', fired: false, paused: false, left: sec };
    if (!timerTick) timerTick = setInterval(drawTimer, 250);
    drawTimer();
  }
  function stopTimer() { timer = null; if (timerTick) clearInterval(timerTick); timerTick = null; const el = $('#timer'); if (el) el.remove(); document.body.classList.remove('timer-on'); }
  function timerLeft() { return timer.paused ? timer.left : Math.round((timer.end - Date.now()) / 1000); }
  function drawTimer() {
    if (!timer) return;
    let el = $('#timer');
    if (!el) { el = document.createElement('div'); el.id = 'timer'; el.className = 'timer'; document.body.appendChild(el); document.body.classList.add('timer-on'); }
    const left = timerLeft();
    if (left <= 0 && !timer.fired && !timer.paused) { timer.fired = true; buzz(600); setTimeout(() => buzz(600), 900); beep(); }
    el.className = 'timer' + (left <= 0 ? ' over' : '');
    const t = left >= 0 ? fmtRest(left) : '+' + fmtRest(-left);
    const pct = timer.total ? Math.max(0, Math.min(1, left / timer.total)) : 0;
    el.innerHTML = `<div class="tbar" style="width:${pct * 100}%"></div><span class="t">${t}</span><span class="grow small tl">${left > 0 ? (timer.paused ? 'Paused · ' : '') + esc(timer.label) : 'Go — next set'}</span>
      <button data-act="t-sub" aria-label="Minus 15 seconds">−15</button><button data-act="t-add" aria-label="Plus 30 seconds">+30</button>
      <button data-act="t-pause" aria-label="${timer.paused ? 'Resume' : 'Pause'}">${timer.paused ? icon('play', 'icon ti') : icon('pause', 'icon ti')}</button><button data-act="t-stop" aria-label="Stop">${icon('x', 'icon ti')}</button>`;
  }
  function timerPresets() {
    return `<div class="row wrap tpre"><span class="eyebrow" style="margin:0 4px 0 0">Rest timer</span>${[60, 90, 120, 180].map((s) => `<button class="chip" data-act="t-start" data-s="${s}">${s < 120 ? s + 's' : s / 60 + ' min'}</button>`).join('')}</div>`;
  }

  // ---------- render ----------
  function render() {
    const views = { today: viewToday, history: viewHistory, body: viewBody, goals: viewGoals, settings: viewSettings };
    $('#app').innerHTML = views[tab]();
    $('#tabs').innerHTML = ['today', 'history', 'body', 'goals', 'settings'].map((t) => `<button class="${t === tab ? 'on' : ''}" data-tab="${t}">${icon(t)}<span>${{ today: 'Train', history: 'History', body: 'Body', goals: 'Goals', settings: 'Settings' }[t]}</span></button>`).join('');
  }

  // ---------- data in/out ----------
  const AUTO_DIR = 'HONNE-Lift';
  async function autoBackup(force) {
    if (!native || !P.Filesystem) { if (force) toast('Auto-backup works in the installed app only'); return; }
    const last = S.settings.lastAutoBackup;
    if (!force && last && daysBetween(last.date, iso()) < 7) return;
    const name = 'honne-lift-backup-' + iso() + '.json';
    const data = JSON.stringify(Object.assign({ exportedAt: new Date().toISOString(), app: 'honne-lift', auto: true }, S, { settings: Object.assign({}, S.settings, { lastAutoBackup: null }) }), null, 2);
    let where = null, err = null;
    for (const dir of ['DOCUMENTS', 'EXTERNAL', 'DATA']) {
      try { await P.Filesystem.writeFile({ path: AUTO_DIR + '/' + name, data, directory: dir, encoding: 'utf8', recursive: true }); where = dir; break; } catch (e) { err = e; }
    }
    if (!where) { S.settings.lastAutoBackupError = String(err && err.message || err); save(); if (force) toast('Backup failed: ' + S.settings.lastAutoBackupError); return; }
    S.settings.lastAutoBackup = { date: iso(), dir: where, name }; delete S.settings.lastAutoBackupError; save();
    try { // keep the newest 8
      const ls = await P.Filesystem.readdir({ path: AUTO_DIR, directory: where });
      const files = (ls.files || []).map((f) => (typeof f === 'string' ? f : f.name)).filter((n) => /^honne-lift-backup-\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort();
      for (const f of files.slice(0, Math.max(0, files.length - 8))) await P.Filesystem.deleteFile({ path: AUTO_DIR + '/' + f, directory: where });
    } catch (e) {}
    if (force) toast('Backed up to ' + (where === 'DOCUMENTS' ? 'Documents/' : where === 'EXTERNAL' ? 'app storage/' : 'internal/') + AUTO_DIR);
    if (tab === 'settings') render();
  }

  async function exportData() {
    const name = 'honne-lift-backup-' + iso() + '.json';
    const data = JSON.stringify(Object.assign({ exportedAt: new Date().toISOString(), app: 'honne-lift' }, S), null, 2);
    if (native && P.Filesystem && P.Share) {
      try {
        const res = await P.Filesystem.writeFile({ path: name, data, directory: 'CACHE', encoding: 'utf8' });
        await P.Share.share({ title: 'HONNE Lift backup', files: [res.uri], dialogTitle: 'Save backup' });
        return;
      } catch (e) { if (String(e && e.message).match(/cancel/i)) return; toast('Share failed, saving to Documents'); }
      try { await P.Filesystem.writeFile({ path: name, data, directory: 'DOCUMENTS', encoding: 'utf8' }); toast('Saved to Documents/' + name); return; } catch (e) { toast('Export failed: ' + e.message); return; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = name; a.click();
  }
  function pickFile(cb) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json,*/*';
    inp.onchange = () => { const f = inp.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { try { cb(JSON.parse(rd.result)); } catch (e) { toast('That file is not valid JSON'); } }; rd.readAsText(f); };
    inp.click();
  }
  function validProgram(p) {
    return p && Array.isArray(p.days) && p.days.length && p.days.every((d) => d.id && d.name && Array.isArray(d.exercises) && d.exercises.every((e) => e.name));
  }
  function importProgram(obj) {
    if (obj && obj.schema === 'honne-cardio/1' && Array.isArray(obj.sessions)) { S.cardioPlan = obj; save(); render(); return toast('Loaded ' + obj.name); }
    const p = obj.program && !obj.days ? obj.program : obj;
    if (!validProgram(p)) return toast('Not a program file');
    p.days.forEach((d) => { d.weekday = Number(d.weekday); d.exercises.forEach((e) => { ['sets', 'repMin', 'repMax', 'rpe', 'rest', 'increment'].forEach((k) => { if (e[k] != null) e[k] = Number(e[k]); }); }); });
    S.program = p; save(); render(); toast('Loaded ' + p.name);
  }
  function importBackup(obj) {
    if (!obj || !Array.isArray(obj.sessions) || !obj.program) return toast('Not a HONNE Lift backup');
    sheet(`<h2>Restore backup?</h2><p>This replaces what is on this phone with ${obj.sessions.length} sessions and ${(obj.body || []).length} weigh-ins from ${obj.exportedAt ? obj.exportedAt.slice(0, 10) : 'the file'}.</p>
      <div class="row"><button class="btn ghost grow" data-act="close-sheet">Cancel</button><button class="btn primary grow" data-act="confirm-restore">Restore</button></div>`);
    pendingRestore = obj;
  }
  let pendingRestore = null;

  // ---------- events ----------
  function onClick(ev) {
    const tb = ev.target.closest('[data-tab]');
    if (tb) { if (tb.dataset.tab === 'today' && tab === 'today') calOffset = 0; tab = tb.dataset.tab; render(); window.scrollTo(0, 0); return; }
    if (suppressClick) { suppressClick = false; return; }
    const el = ev.target.closest('[data-act]'); if (!el) return;
    const act = el.dataset.act, a = S.active;
    const ei = el.dataset.ei != null ? +el.dataset.ei : null, si = el.dataset.si != null ? +el.dataset.si : null;
    switch (act) {
      case 'start':
        if (S.active) return toast('Finish or discard the open session first');
        startSession(el.dataset.id); break;
      case 'tick': {
        const s = a.entries[ei].sets[si];
        if (!s.done) {
          if (!s.w && s.w !== 0) { const prev = si > 0 ? a.entries[ei].sets[si - 1].w : ''; s.w = prev; }
          if (!s.r) return toast('Enter reps first');
          s.done = true; startTimer(a.entries[ei].target.rest, a.entries[ei].name); buzz(30);
          // carry weight to next empty set
          const nx = a.entries[ei].sets[si + 1]; if (nx && !nx.done && !nx.w) nx.w = s.w;
        } else s.done = false;
        save(); rerenderKeepScroll(); break;
      }
      case 'add-set': { const st = a.entries[ei].sets; const l = st[st.length - 1] || {}; st.push({ w: l.w || '', r: '', rpe: '', done: false }); save(); rerenderKeepScroll(); break; }
      case 'del-set': a.entries[ei].sets.pop(); save(); rerenderKeepScroll(); break;
      case 'add-ex':
        sheet(`<h2>Add exercise</h2><label class="field"><span>Name</span><input type="text" id="nx-name" list="nx-list" placeholder="e.g. Dips"><datalist id="nx-list">${allExerciseNames().map((n) => `<option value="${esc(n)}">`).join('')}</datalist></label>
          <div class="grid3"><label class="field"><span>Sets</span><input type="number" id="nx-sets" value="3"></label><label class="field"><span>Reps min</span><input type="number" id="nx-min" value="8"></label><label class="field"><span>Reps max</span><input type="number" id="nx-max" value="12"></label></div>
          <div class="row"><button class="btn ghost grow" data-act="close-sheet">Cancel</button><button class="btn primary grow" data-act="save-ex">Add</button></div>`); break;
      case 'save-ex': {
        const name = $('#nx-name').value.trim(); if (!name) return;
        const t = { sets: +$('#nx-sets').value || 3, repMin: +$('#nx-min').value || 8, repMax: +$('#nx-max').value || 12, rpe: 8, rest: 90, increment: 2.5 };
        const cue = progression(name, t);
        a.entries.push({ name, notes: '', target: t, sets: Array.from({ length: t.sets }, () => ({ w: cue.weight != null ? kg(cue.weight) : '', r: '', rpe: '', done: false })) });
        save(); closeSheet(); rerenderKeepScroll(); break;
      }
      case 'ex-menu':
        sheet(`<h2>${esc(a.entries[ei].name)}</h2><label class="field"><span>Swap for (this session only)</span><input type="text" id="sw-name" list="sw-list" value="${esc(a.entries[ei].name)}"><datalist id="sw-list">${allExerciseNames().map((n) => `<option value="${esc(n)}">`).join('')}</datalist></label>
          <div class="row"><button class="btn danger" data-act="rm-ex" data-ei="${ei}">Remove</button><button class="btn primary grow" data-act="swap-ex" data-ei="${ei}">Save</button></div>`); break;
      case 'swap-ex': { const n = $('#sw-name').value.trim(); if (n) a.entries[ei].name = n; save(); closeSheet(); rerenderKeepScroll(); break; }
      case 'rm-ex': a.entries.splice(ei, 1); save(); closeSheet(); rerenderKeepScroll(); break;
      case 'finish': {
        const done = a.entries.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
        if (!done) return toast('No sets ticked yet');
        const open = a.entries.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0);
        if (open) { sheet(`<h2>Finish session?</h2><p>${open} set${open > 1 ? 's are' : ' is'} not ticked and will not be saved.</p><div class="row"><button class="btn ghost grow" data-act="close-sheet">Keep going</button><button class="btn primary grow" data-act="finish-now">Finish</button></div>`); break; }
        finishSession(); break;
      }
      case 'finish-now': closeSheet(true); finishSession(); break;
      case 'discard': sheet(`<h2>Discard this session?</h2><p>Nothing from it will be saved.</p><div class="row"><button class="btn ghost grow" data-act="close-sheet">Cancel</button><button class="btn danger grow" data-act="discard-now">Discard</button></div>`); break;
      case 'discard-now': S.active = null; stopTimer(); save(); closeSheet(); render(); break;
      case 't-add': if (timer) { if (timer.paused) timer.left += 30; else timer.end += 30000; timer.total += 30; timer.fired = timerLeft() <= 0 && timer.fired; drawTimer(); } break;
      case 't-sub': if (timer) { if (timer.paused) timer.left = Math.max(0, timer.left - 15); else timer.end -= 15000; drawTimer(); } break;
      case 't-pause': if (timer) { if (timer.paused) { timer.end = Date.now() + timer.left * 1000; timer.paused = false; } else { timer.left = Math.max(0, timerLeft()); timer.paused = true; } drawTimer(); } break;
      case 't-start': startTimer(+el.dataset.s, 'Rest'); break;
      case 't-stop': stopTimer(); break;
      case 'session': showSession(el.dataset.id); break;
      case 'del-session': sheet(`<h2>Delete this session?</h2><p>This cannot be undone unless you have a backup.</p><div class="row"><button class="btn ghost grow" data-act="close-sheet">Cancel</button><button class="btn danger grow" data-act="del-session-now" data-id="${el.dataset.id}">Delete</button></div>`); break;
      case 'del-session-now': S.sessions = S.sessions.filter((s) => s.id !== el.dataset.id); save(); closeSheet(); render(); break;
      case 'hist-ex': histEx = el.dataset.name; render(); break;
      case 'log-cardio': cardioSheet(iso()); break;
      case 'tile': tileSheet(el.dataset.w, el.dataset.key); break;
      case 'cal-prev': calOffset--; render(); break;
      case 'cal-next': calOffset++; render(); break;
      case 'cal-today': calOffset = 0; render(); break;
      case 'start-item': {
        if (S.active) return toast('Finish or discard the open session first');
        const it = findItem(el.dataset.w, el.dataset.key); closeSheet(true); startSession(it.id, it.week, it.wISO); break;
      }
      case 'log-item': { const it = findItem(el.dataset.w, el.dataset.key); cardioSheet(iso() < it.date ? iso() : it.date, null, it); break; }
      case 'move-pick': moveScopeSheet(el.dataset.w, el.dataset.key, el.dataset.to); break;
      case 'move-do': moveItem(el.dataset.w, el.dataset.key, el.dataset.to, el.dataset.scope); break;
      case 'move-reset': setOverride(el.dataset.w, el.dataset.key, null); save(); closeSheet(); render(); break;
      case 'skip-item': setOverride(el.dataset.w, el.dataset.key, el.dataset.un ? null : 'skip'); save(); closeSheet(); render(); break;
      case 'log-cardio-any':
        sheet(`<h2>Which session?</h2>${S.cardioPlan.sessions.map((x) => `<button class="btn ghost block" style="margin-bottom:8px" data-act="log-cardio-id" data-id="${x.id}">${esc(x.name)}</button>`).join('')}<button class="btn ghost block" style="margin-bottom:8px" data-act="log-hike">Outdoor hike</button><button class="btn ghost block" data-act="close-sheet">Cancel</button>`); break;
      case 'log-cardio-id': cardioSheet(iso(), el.dataset.id); break;
      case 'log-hike': cardioSheet(iso(), null, { id: '', week: cardioWeek(iso()), minutes: 180, benchmark: false, name: 'Outdoor hike', settings: 'Log distance and elevation gain from your watch or map.', notes: '', wISO: '', type: 'hike' }); setTimeout(() => { const b = document.querySelector('[data-act=c-type][data-t=hike]'); if (b) b.click(); }, 0); break;
      case 'save-cardio': {
        const m = num($('#c-min').value); if (!m) return toast('Enter minutes');
        const ty = $('#c-type').value;
        const rec = { id: uid(), date: $('#c-date').value || iso(), sessionId: $('#c-sid').value, name: $('#c-name').value, minutes: m, avgHr: num($('#c-hr').value), rpe: num($('#c-rpe').value), benchmark: !!$('#c-bench').value, planWeek: $('#c-pw').value || (($('#c-sid').value) ? weekStart($('#c-date').value || iso()) : ''), type: ty };
        if (ty === 'treadmill') Object.assign(rec, { incline: num($('#c-inc').value), speed: num($('#c-spd').value), packKg: num($('#c-pack1').value) });
        if (ty === 'stairs') Object.assign(rec, { floors: num($('#c-floors').value), level: num($('#c-level').value), packKg: num($('#c-pack2').value) });
        if (ty === 'hike') Object.assign(rec, { distKm: num($('#c-dist').value), gainM: num($('#c-gain').value), packKg: num($('#c-pack3').value) });
        rec.vert = vertOf(Object.assign({}, rec, { vert: null }));
        rec.setting = cardioSummary(rec);
        S.cardio.push(rec);
        save(); closeSheet(); render(); toast('Cardio logged'); break;
      }
      case 'c-type': {
        const t = el.dataset.t; $('#c-type').value = t;
        document.querySelectorAll('[data-act=c-type]').forEach((b) => b.classList.toggle('on', b.dataset.t === t));
        document.querySelectorAll('.cf').forEach((g) => { g.hidden = !g.classList.contains('cf-' + t); });
        break;
      }
      case 'del-cardio': S.cardio = S.cardio.filter((x) => x.id !== el.dataset.id); save(); render(); break;
      case 'add-body': addBodySheet(); break;
      case 'save-body': {
        const e = { id: uid(), date: $('#b-date').value || iso(), weight: num($('#b-w').value), waist: num($('#b-waist').value), neck: num($('#b-neck').value), bf: num($('#b-bf').value) };
        if (e.weight == null && e.waist == null && e.bf == null) return toast('Enter at least a weight');
        S.body.push(e); save(); closeSheet(); render(); break;
      }
      case 'del-body': S.body = S.body.filter((b) => b.id !== el.dataset.id); save(); render(); break;
      case 'add-goal': addGoalSheet(); break;
      case 'edit-trips': editTripsSheet(); break;
      case 'save-goal': { const w = num($('#g-w').value), r = num($('#g-r').value); if (!w || !r) return toast('Enter weight and reps'); S.goals.lifts.push({ name: $('#g-name').value, weight: w, reps: r }); save(); closeSheet(); render(); break; }
      case 'del-goal': S.goals.lifts.splice(+el.dataset.i, 1); save(); render(); break;
      case 'edit-program': editProgramSheet(0); sheetOnClose = render; break;
      case 'edit-day': editProgramSheet(+el.dataset.i); sheetOnClose = render; break;
      case 'pe-add': { const d = S.program.days[+el.dataset.d]; d.exercises.push({ name: 'New exercise', sets: 3, repMin: 8, repMax: 12, rpe: 8, rest: 90, increment: 2.5 }); save(); editProgramSheet(+el.dataset.d); sheetOnClose = render; break; }
      case 'pe-del': { const d = S.program.days[+el.dataset.d]; d.exercises.splice(+el.dataset.e, 1); save(); editProgramSheet(+el.dataset.d); sheetOnClose = render; break; }
      case 'pe-up': { const d = S.program.days[+el.dataset.d], i = +el.dataset.e; [d.exercises[i - 1], d.exercises[i]] = [d.exercises[i], d.exercises[i - 1]]; save(); editProgramSheet(+el.dataset.d); sheetOnClose = render; break; }
      case 'import-program': pickFile(importProgram); break;
      case 'export': exportData(); break;
      case 'import': pickFile(importBackup); break;
      case 'confirm-restore': if (pendingRestore) { const o = pendingRestore; delete o.exportedAt; delete o.app; delete o.auto; S = Object.assign(defaults(), o); pendingRestore = null; save(); closeSheet(); render(); toast('Backup restored'); } break;
      case 'wipe': sheet(`<h2>Erase all data?</h2><p>Type ERASE to confirm. Export a backup first if you might want it.</p><input type="text" id="wipe-txt"><div class="row" style="margin-top:16px"><button class="btn ghost grow" data-act="close-sheet">Cancel</button><button class="btn danger grow" data-act="wipe-now">Erase</button></div>`); break;
      case 'wipe-now': if ($('#wipe-txt').value === 'ERASE') { S = defaults(); save(); closeSheet(); render(); toast('Erased'); } else toast('Type ERASE to confirm'); break;
      case 'check-update': checkUpdate(true); break;
      case 'backup-now': autoBackup(true); break;
      case 'apply-update': if (pendingBundle && P.CapacitorUpdater) { if (S.active) { toast('Session in progress: it stays saved'); } save(); P.CapacitorUpdater.set({ id: pendingBundle.id }).catch((e) => toast('Apply failed: ' + e.message)); } break;
      case 'theme': S.settings.theme = el.dataset.t; save(); applyTheme(); render(); break;
      case 'close-sheet': closeSheet(); break;
    }
  }
  function rerenderKeepScroll() { const y = window.scrollY; render(); window.scrollTo(0, y); }

  function onInput(ev) {
    const t = ev.target;
    if (t.dataset.f && S.active) { const s = S.active.entries[+t.dataset.ei].sets[+t.dataset.si]; s[t.dataset.f] = t.value; save(); return; }
    if (t.dataset.trip != null) {
      S.trips = S.trips || JSON.parse(JSON.stringify(DEFAULT_TRIPS));
      const tr = S.trips[+t.dataset.trip]; if (t.value) { tr.date = t.value; tr.set = true; } save(); return;
    }
    if (t.dataset.set) {
      const [obj, key] = t.dataset.set.split('.');
      S[obj][key] = t.type === 'number' ? num(t.value) : t.value; save(); return;
    }
    if (t.dataset.pe) {
      const d = S.program.days[+t.dataset.d];
      if (t.dataset.pe === 'day.name') d.name = t.value;
      else if (t.dataset.pe === 'day.weekday') d.weekday = +t.value;
      else { const e = d.exercises[+t.dataset.e]; const k = t.dataset.pe; e[k] = k === 'name' ? t.value : num(t.value); if (k === 'sets') delete e.setsByWeek; if (k === 'rpe') delete e.rpeByWeek; }
      save();
    }
  }

  document.addEventListener('click', onClick);
  document.addEventListener('input', onInput);
  document.addEventListener('change', onInput);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) drawTimer(); });
  if (P.App && P.App.addListener) P.App.addListener('backButton', () => { if ($('#sheet')) closeSheet(); else if (tab !== 'today') { tab = 'today'; render(); } else if (P.App.minimizeApp) P.App.minimizeApp(); });

  // ---------- live updates (web bundle, Capgo updater in manual mode) ----------
  let updateNote = '';
  let pendingBundle = null;
  async function checkUpdate(manual) {
    if (!native || !P.CapacitorUpdater || !window.UPDATE_URL) { if (manual) toast('Updates work in the installed app only'); return; }
    try {
      const http = window.capacitorExports && window.capacitorExports.CapacitorHttp;
      const res = await http.get({ url: window.UPDATE_URL + '?t=' + Date.now(), responseType: 'json' });
      if (res.status !== 200) throw new Error('HTTP ' + res.status);
      const m = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
      if (!m || !m.version || m.version === window.APP_VERSION) { updateNote = 'Up to date (' + window.APP_VERSION + ')'; if (manual) toast(updateNote); return; }
      if (m.minNative && m.minNative > (window.NATIVE_VERSION || 1)) {
        updateNote = 'Version ' + m.version + ' needs a new APK. Download it from the latest release.';
        if (manual || !localStorage.getItem('apk-nag-' + m.version)) { toast('New APK needed for ' + m.version); localStorage.setItem('apk-nag-' + m.version, '1'); }
        return;
      }
      let b = null;
      try { const ls = await P.CapacitorUpdater.list(); b = ((ls && ls.bundles) || []).find((x) => x.version === m.version && (x.status === 'success' || x.status === 'pending')) || null; } catch (e) {}
      if (!b) { if (manual) toast('Downloading ' + m.version + '…'); b = await P.CapacitorUpdater.download({ url: m.url, version: m.version, checksum: m.checksum }); }
      pendingBundle = { id: b.id, version: m.version };
      if (!S.active && !$('#sheet')) {
        // apply right away: reloads the app into the new version (data is untouched)
        toast('Updating to ' + m.version + '…');
        await new Promise((r) => setTimeout(r, 800));
        await P.CapacitorUpdater.set({ id: b.id });
        return;
      }
      await P.CapacitorUpdater.next({ id: b.id });
      updateNote = 'Update ' + m.version + ' is ready. It applies after this session, or tap Apply now';
      toast('Update ready');
    } catch (e) { updateNote = 'Update check failed: ' + (e && e.message ? e.message : e); if (manual) toast(updateNote); }
    if (tab === 'settings') render();
  }
  if (native && P.CapacitorUpdater) {
    P.CapacitorUpdater.notifyAppReady().catch(() => {});
    setTimeout(() => checkUpdate(false), 3000);
    if (P.App && P.App.addListener) P.App.addListener('resume', () => { checkUpdate(false); autoBackup(false); });
  }

  applyTheme();
  setTimeout(() => autoBackup(false), 1500);
  window.__honne = { get state() { return S; }, render, importProgram, setTab: (t) => { tab = t; render(); } };
  render();
})();
