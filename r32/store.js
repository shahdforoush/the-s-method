// Local persistence and program helpers. All data stays on the device.
import { cleanProgram, checkBackup } from './clean.js';
import { warmupPlan } from './warmups.js';

const K = {
  program: 'aurum.program',
  state: 'aurum.state',
  sessions: 'aurum.sessions',
  checkins: 'aurum.checkins',
  waist: 'aurum.waist',
  draft: 'aurum.draft',
  mine: 'aurum.myprograms',
  nutrition: 'aurum.nutrition',
  diary: 'aurum.diary',
  foods: 'aurum.foods',
  exercises: 'aurum.exercises',
  revs: 'aurum.revs',
};

// Big records are parsed once and reused until the saved text changes.
const KEEP = new Set([K.program, K.sessions, K.diary, K.foods, K.checkins]), kept = new Map();
const read = (k, fallback) => {
  try {
    const v = localStorage.getItem(k); if (!v) return fallback;
    if (!KEEP.has(k)) return JSON.parse(v);
    const c = kept.get(k); if (c?.v === v) return c.x;
    const x = JSON.parse(v); kept.set(k, { v, x }); return x;
  }
  catch { return fallback; }
};
const write = (k, v) => { kept.delete(k); localStorage.setItem(k, JSON.stringify(v)); };

export const store = {
  get program() { return read(K.program, null); },
  get myPrograms() { return read(K.mine, {}); },
  // rev: which published version this copy is. Unknown after loading from a link, so the next check looks again.
  saveMyProgram(p, rev) { const m = this.myPrograms, r = this.revs; m[p.id] = p; write(K.mine, m); if (rev) r[p.id] = rev; else delete r[p.id]; write(K.revs, r); },
  get revs() { return read(K.revs, {}); },
  removeMyProgram(id) { const m = this.myPrograms; delete m[id]; write(K.mine, m); },
  set program(p) { write(K.program, p); },
  // Exercises the client added to the library themselves.
  get exercises() { return read(K.exercises, []); },
  set exercises(list) { write(K.exercises, list); },

  get state() {
    return { week: 1, rehabPhase: {}, restCompound: 150, restIsolation: 75, swaps: {}, restSound: true, keepAwake: true, checkinDay: null, startedOn: null, consent: null, wUnit: null, exUnits: {}, byProgram: {}, cloudAt: null, ...read(K.state, {}) };
  },
  patchState(patch) { write(K.state, { ...this.state, ...patch }); },

  get sessions() { return read(K.sessions, []); },
  addSession(s) { const all = this.sessions; all.push(s); write(K.sessions, all); },
  deleteSession(id) { write(K.sessions, this.sessions.filter(s => s.id !== id)); },

  get checkins() { return read(K.checkins, {}); },
  setCheckin(date, data) { const c = this.checkins; c[date] = { ...(c[date] || {}), ...data }; write(K.checkins, c); },

  get waist() { return read(K.waist, {}); },
  setWaist(date, v) { const w = this.waist; if (v === null) delete w[date]; else w[date] = v; write(K.waist, w); },

  get draft() { return read(K.draft, null); },
  set draft(d) { d ? write(K.draft, d) : localStorage.removeItem(K.draft); },

  // Food: the plan with its reviews, the diary by date, and the client's own foods and saved meals.
  get nutrition() { return read(K.nutrition, null); },
  set nutrition(n) { n ? write(K.nutrition, n) : localStorage.removeItem(K.nutrition); },
  get diary() { return read(K.diary, {}); },
  saveDay(date, list) {
    const d = this.diary; if (list.length) d[date] = list; else delete d[date];
    // Storage on the phone is small, so days older than four months keep only their totals.
    const old = isoDate(new Date(Date.now() - 120 * 864e5));
    for (const [k, v] of Object.entries(d)) if (k < old && v.length > 1) {
      const sum = key => Math.round(v.reduce((a, x) => a + (Number(x[key]) || 0), 0) * 10) / 10;
      d[k] = [{ id: k, meal: 'snacks', name: 'Day total', kcal: sum('kcal'), p: sum('p'), c: sum('c'), f: sum('f'), fb: sum('fb') }];
    }
    write(K.diary, d);
  },
  get foods() { return { mine: [], recent: [], favs: [], meals: [], ...read(K.foods, {}) }; },
  patchFoods(patch) { write(K.foods, { ...this.foods, ...patch }); },

  exportAll() {
    return {
      app: 'aurum', exportedAt: new Date().toISOString(),
      programId: this.program?.id, programTitle: this.program?.title, units: this.program?.units === 'kg' ? 'kg' : 'lb',
      dayNames: Object.fromEntries((this.program?.days || []).map(d => [d.id, d.name])),
      state: this.state, sessions: this.sessions, checkins: this.checkins, waist: this.waist,
      nutrition: this.nutrition, diary: this.diary, foods: this.foods,
      programs: Object.values(this.myPrograms).filter(p => p.own), exercises: this.exercises,
    };
  },
  importAll(data) {
    if (!data || data.app !== 'aurum') throw new Error('Not a backup file from this app.');
    const unit = okUnit(data.units) || programUnit();
    data = checkBackup(data);
    if (data.sessions) stampUnits(data.sessions, unit);
    if (data.state) write(K.state, data.state);
    if (data.sessions) write(K.sessions, data.sessions);
    if (data.checkins) write(K.checkins, data.checkins);
    if (data.waist) write(K.waist, data.waist);
    if (data.nutrition) write(K.nutrition, data.nutrition);
    if (data.diary) write(K.diary, data.diary);
    if (data.foods) write(K.foods, data.foods);
  },
  resetAll() { Object.values(K).forEach(k => localStorage.removeItem(k)); },
};

// ---------- Weight units ----------
// Each logged exercise keeps the unit it was typed in (entry.u), so nothing is ever rounded in storage.
const KG = 0.45359237;
const okUnit = u => (u === 'kg' || u === 'lb' ? u : null);
const programUnit = () => okUnit(store.program?.units) || 'lb';
export const entryUnit = e => okUnit(e?.u) || programUnit();
/** The unit this exercise is logged in: the client's pick for it, then their usual unit, then the program's. */
export function unitFor(exId) { const s = store.state; return okUnit(s.exUnits?.[exId]) || okUnit(s.wUnit) || programUnit(); }
export const convert = (w, from, to) => (from === to ? w : to === 'kg' ? w * KG : w / KG);
/** A weight carried over from the other unit, rounded to something that can be loaded. */
export function carry(w, from, to) {
  const n = Number(w);
  if (from === to || w === '' || w === null || w === undefined || !Number.isFinite(n)) return w ?? '';
  const step = to === 'kg' ? 0.5 : 1; return String(Math.round(convert(n, from, to) / step) * step);
}
function stampUnits(sessions, unit) {
  let changed = false;
  for (const s of sessions) for (const e of Object.values(s.entries || {})) if (e && !okUnit(e.u)) { e.u = unit; changed = true; }
  return changed;
}
// Logs from before units could be chosen are in the program's unit.
{ const all = store.sessions, d = store.draft; if (stampUnits(all, programUnit())) write(K.sessions, all); if (d && stampUnits([d], programUnit())) write(K.draft, d); }

// ---------- Dates ----------
export const today = () => isoDate(new Date());
export function isoDate(d) {
  const z = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
export const parseDate = s => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
export const fmtDate = (s, opts = { month: 'short', day: 'numeric' }) => parseDate(s).toLocaleDateString(undefined, opts);

// ---------- Program helpers ----------
/** Checks and cleans a program from outside the app. Always use the returned copy. */
export function validateProgram(raw) {
  const p = raw && typeof raw === 'object' ? cleanProgram(raw) : null;
  if (!p || typeof p !== 'object') throw new Error('Program file is empty or unreadable.');
  if (!Array.isArray(p.days) || !p.days.length) throw new Error('Program has no training days.');
  if (!Array.isArray(p.weeks) || !p.weeks.length) throw new Error('Program has no week plan.');
  if (!p.title) throw new Error('Program has no title.');
  return p;
}

export const weekInfo = (p, w) => p.weeks.find(x => x.week === w) || p.weeks[p.weeks.length - 1];

export function setsFor(item, wk) {
  const base = item.sets || 3;
  switch (wk.sets) {
    case 'two': return Math.min(2, base);
    case 'half': return Math.max(1, Math.ceil(base / 2));
    case 'plus': return base + (item.priority ? 1 : 0);
    default: return base;
  }
}

/** Convert an RIR target such as "2–3" into RPE ("7–8"). */
export function toRpe(rir) {
  if (rir === null || rir === undefined || rir === '') return null;
  return String(rir).split(/[–-]/).map(x => String(10 - Number(x))).reverse().join('–');
}

/** RPE target for an item in a week. Items can override with their own `rpe`. */
export function rpeFor(item, wk) {
  if (item.rpe) return item.rpe;
  if (item.kind === 'compound') return wk.rpeCompound ?? toRpe(wk.rirCompound);
  if (item.kind === 'isolation') return wk.rpeIsolation ?? toRpe(wk.rirIsolation);
  return null;
}

/** Days are organised into blocks. Older programs list `items`: each becomes its own block. */
export function dayBlocks(day) {
  if (Array.isArray(day.blocks)) return day.blocks;
  return (day.items || []).map(i => ({
    title: i.rehab ? 'Rehab' : i.kind ? i.kind[0].toUpperCase() + i.kind.slice(1) : 'Exercise',
    format: 'straight', items: [i],
  }));
}

export function formatLabel(format, n) {
  if (format === 'circuit') return 'Circuit';
  if (format !== 'superset' || n < 2) return '';
  return n === 2 ? 'Superset' : n === 3 ? 'Triset' : 'Giant set';
}

export const blockLetter = i => String.fromCharCode(65 + i);
export const slotKey = (dayId, slot) => `${dayId}/${slot}`;

/** Technique (drop set, rest-pause) applies from its start week and never in a deload. */
export function techniqueFor(item, wk) {
  const t = item.technique;
  if (!t || wk.deload || (t.fromWeek && wk.week < t.fromWeek)) return null;
  return t;
}
export function techLabel(t) {
  if (!t) return '';
  const n = t.drops || t.extra || 1;
  if (t.type === 'drop') return `last set + ${n} drop${n > 1 ? 's' : ''}`;
  if (t.type === 'restpause') return `last set + ${n} rest-pause`;
  if (t.type === 'myo') return `last set + ${n} myo-rep mini-set${n > 1 ? 's' : ''}`;
  return t.type;
}

/** Resolve a day item into a concrete exercise for the given week. */
export function resolveItem(p, item, wk, state) {
  if (item.rehab) {
    const block = p.rehab?.find(r => r.id === item.rehab);
    if (!block?.phases?.length) return null;
    const phaseN = state.rehabPhase[block.id] || 1;
    const ph = block.phases.find(x => x.phase === phaseN) || block.phases[0];
    return {
      id: `rehab-${block.id}-p${ph.phase}`, slot: `rehab-${block.id}`, rehabId: block.id, isRehab: true,
      name: ph.exercise, alt: block.title, phase: ph, rehabGate: block.gate,
      sets: wk.deload ? Math.max(1, Math.ceil(ph.sets / 2)) : ph.sets, reps: ph.reps, kind: 'rehab',
      track: ph.track, notes: ph.notes, pain: [block.painKey], rpe: null,
    };
  }
  const { technique, byWeek, ...rest } = item;
  const o = byWeek?.[wk.week] || {};
  return {
    ...rest, slot: item.id, reps: o.reps ?? item.reps, pct: o.pct ?? item.pct, weekNote: o.note || "",
    sets: o.sets ?? setsFor(item, wk), rpe: o.rpe ?? rpeFor(item, wk), technique: techniqueFor(item, wk),
  };
}

/** Apply a client's saved swap ("use X instead of Y on this day") to a resolved item. */
export function applySwap(day, it, wk, state) {
  const s = !it.isRehab && state.swaps?.[slotKey(day.id, it.slot)];
  if (!s) return it;
  const kind = s.kind || it.kind;
  return {
    ...it, id: s.id, name: s.name, alt: '', notes: '', swap: '', kind, track: s.track || it.track,
    rpe: rpeFor({ kind }, wk), pct: undefined, swappedFrom: it.name, swapReason: s.reason || '', savedSwap: true,
  };
}

// Which muscle an exercise trains, known once the exercise library has loaded.
let muscleOf = () => '';
export const useMuscles = fn => (muscleOf = fn);

/** A day's blocks with every item resolved for the week, swaps and warm-up sets applied. */
export function resolveDay(p, day, wk, state) {
  const blocks = dayBlocks(day).map(b => ({
    title: b.title || '', format: b.format || 'straight', rest: b.rest ?? null, notes: b.notes || '',
    items: (b.items || []).map(i => resolveItem(p, i, wk, state)).filter(Boolean).map(i => applySwap(day, i, wk, state)),
  })).filter(b => b.items.length);
  const flat = blocks.flatMap(b => b.items), plan = warmupPlan(flat, muscleOf);
  flat.forEach((it, i) => (it.warmup = plan[i]));
  return blocks;
}

/** Next day to train in the current week. */
export function nextDay(p, sessions, week) {
  const done = new Set(sessions.filter(s => s.week === week).map(s => s.dayId));
  return p.days.find(d => !done.has(d.id)) || p.days[0];
}

export const daysDoneInWeek = (sessions, week) => new Set(sessions.filter(s => s.week === week).map(s => s.dayId));

export function lastEntry(sessions, exId, beforeId) {
  for (let i = sessions.length - 1; i >= 0; i--) {
    const s = sessions[i];
    if (s.id === beforeId) continue;
    const e = s.entries?.[exId];
    if (e && e.sets?.some(x => x.done)) return { session: s, entry: e };
  }
  return null;
}

export const repRange = reps => {
  const m = String(reps).match(/(\d+)\s*[–-]\s*(\d+)/);
  if (m) return [Number(m[1]), Number(m[2])];
  const n = String(reps).match(/\d+/);
  return n ? [Number(n[0]), Number(n[0])] : [null, null];
};

/** Working weight from a %1RM target: the coach-entered max, else the best estimated max in the log. */
export function pctTarget(p, it, sessions, unit = okUnit(p.units) || 'lb') {
  if (!it.pct || it.track !== "load") return null;
  const nums = String(it.pct).match(/\d+(\.\d+)?/g)?.map(Number);
  if (!nums?.length) return null;
  const pct = nums.reduce((a, b) => a + b, 0) / nums.length;
  let max = convert(Number(p.maxes?.[it.id]) || 0, okUnit(p.units) || 'lb', unit), from = "1RM";
  if (!max) {
    from = "est. 1RM";
    for (const s of sessions) for (const x of s.entries?.[it.id]?.sets || []) {
      if (x.done && (!x.t || x.t === "set")) max = Math.max(max, convert(e1rm(Number(x.w), Number(x.r)), entryUnit(s.entries[it.id]), unit));
    }
  }
  if (!max) return { pct, w: null, from: "" };
  const step = unit === "kg" ? 2.5 : 5;
  return { pct, w: Math.round((max * pct) / 100 / step) * step, from };
}

export const e1rm = (w, r) => (w > 0 && r > 0 ? w * (1 + Math.min(r, 15) / 30) : 0);

/** Change in strength, in %: best sets of the last 14 days against the four weeks before. Null unless three lifts can be compared. */
export function liftTrend(sessions, end) {
  const age = d => Math.round((parseDate(end) - parseDate(d)) / 864e5), now = {}, was = {};
  for (const s of sessions) {
    const n = age(s.date); if (n < 0 || n >= 42) continue;
    for (const [id, e] of Object.entries(s.entries || {})) for (const x of e.sets || []) {
      const w = Number(x.w), r = Number(x.r), rpe = Number(x.rpe); if (!x.done || (x.t && x.t !== 'set') || !(w > 0 && r > 0)) continue;
      // Reps left in reserve count, so an easy week doesn't look like lost strength.
      const max = convert(e1rm(w, r + (rpe >= 5 && rpe <= 10 ? 10 - rpe : 0)), entryUnit(e), 'lb'), o = n < 14 ? now : was;
      o[id] = Math.max(o[id] || 0, max);
    }
  }
  const ch = Object.keys(now).filter(id => was[id]).map(id => (now[id] / was[id] - 1) * 100).sort((a, b) => a - b);
  return ch.length >= 3 ? (ch[Math.floor((ch.length - 1) / 2)] + ch[Math.ceil((ch.length - 1) / 2)]) / 2 : null;
}

// ---------- Share-link encoding (program travels in the URL fragment, never sent to a server) ----------
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

async function streamBytes(stream, limit = Infinity) {
  const reader = stream.getReader(), parts = []; let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) { reader.cancel(); throw new Error('That program link is too large.'); }
    parts.push(value);
  }
  const out = new Uint8Array(size); let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

export async function encodeProgram(p) {
  const json = new TextEncoder().encode(JSON.stringify(p));
  if ('CompressionStream' in window) {
    const z = await streamBytes(new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw')));
    return 'z.' + b64url(z);
  }
  return 'j.' + b64url(json);
}

export async function decodeProgram(code) {
  // Pasted links can pick up spaces, line breaks or %-encoding; keep only base64url characters.
  code = String(code).trim();
  try { code = decodeURIComponent(code); } catch {}
  const start = code.search(/[zj]\./);
  if (start < 0) throw new Error('That doesn’t look like a program link.');
  const kind = code.slice(start, start + 2);
  if (code.length > 400000) throw new Error('That program link is too long.');
  const body = code.slice(start + 2).replace(/[^A-Za-z0-9_-]/g, '');
  let bytes;
  try { bytes = unb64url(body); } catch { throw new Error('That program link is damaged. Ask your coach to resend it.'); }
  if (kind === 'z.') bytes = await streamBytes(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')), 2e6);
  else if (kind !== 'j.') throw new Error('Unrecognised program link.');
  return validateProgram(JSON.parse(new TextDecoder().decode(bytes)));
}
