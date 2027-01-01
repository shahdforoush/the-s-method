// Everything that comes from outside (program links, program files, backups) passes through here
// before it is stored or shown. Only plain data in the expected shape gets out.

const MAX_TEXT = 4000, MAX_ITEMS = 400, MAX_DEPTH = 12;
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
export const safeId = v => { const s = String(v ?? '').replace(/[^\w.-]+/g, '-').slice(0, 100); return BAD_KEYS.has(s) ? 'x' : s; };
const number = v => { const n = typeof v === 'number' ? v : parseFloat(v); return Number.isFinite(n) && Math.abs(n) < 1e13 ? n : undefined; };

const ID_KEYS = new Set(['id', 'key', 'painKey', 'rehab', 'kind', 'format', 'type', 'track', 'units']);
const NUM_KEYS = new Set(['schema', 'week', 'rest', 'startWeight', 'targetWeight', 'drops', 'extra', 'fromWeek']);
const ID_LISTS = new Set(['cautions', 'pain', 'flags']);

function programValue(v, key, parent, depth) {
  if (v === null || v === undefined || depth > MAX_DEPTH) return undefined;
  if (Array.isArray(v)) return v.slice(0, MAX_ITEMS).map(x => programValue(x, ID_LISTS.has(key) ? 'id' : '', key, depth + 1)).filter(x => x !== undefined);
  if (typeof v === 'object') {
    const out = {};
    // Items of a list see the list's name as their parent ("weeks", "phases", "warmup").
    const here = key || parent;
    for (const [k, x] of Object.entries(v).slice(0, MAX_ITEMS)) {
      if (BAD_KEYS.has(k)) continue;
      const c = programValue(x, k, here, depth + 1);
      if (c !== undefined) out[here === 'maxes' || here === 'byWeek' ? safeId(k) : k] = c;
    }
    return out;
  }
  if (typeof v === 'boolean') return v;
  if (key === 'sets') return parent === 'weeks' ? safeId(v) : clampSets(v);
  if (NUM_KEYS.has(key) || parent === 'maxes' || (key === 'phase' && parent === 'phases')) return number(v);
  if (parent === 'warmup' && (key === 'pct' || (key === 'reps'))) return number(v);
  if (ID_KEYS.has(key)) return safeId(v);
  return String(v).slice(0, MAX_TEXT);
}
const clampSets = v => { const n = number(v); return n === undefined ? undefined : Math.min(20, Math.max(1, Math.round(n))); };

export function cleanProgram(p) {
  const out = programValue(p, '', '', 0);
  if (!out || typeof out !== 'object' || Array.isArray(out)) throw new Error('Program file is empty or unreadable.');
  out.id = out.id || 'program';
  (Array.isArray(out.weeks) ? out.weeks : []).forEach((w, i) => { w.week = Number.isInteger(w.week) && w.week > 0 ? w.week : i + 1; });
  (Array.isArray(out.days) ? out.days : []).forEach((d, i) => { d.id = d.id || `d${i + 1}`; });
  return out;
}

// Backups: free text stays text (it is escaped when shown); every other string loses markup characters.
const FREE_TEXT = new Set(['notes', 'note', 'name', 'title', 'programTitle', 'reason', 'swappedFrom', 'swapReason', 'focus', 'reps', 'alt', 'swap', 'brand', 'label', 'unit', 'lines']);
export function cleanBackup(v, key = '', depth = 0) {
  if (v === null || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string') return FREE_TEXT.has(key) ? v.slice(0, MAX_TEXT) : v.replace(/[<>"'`&]/g, '').slice(0, 200);
  if (depth > MAX_DEPTH || typeof v !== 'object') return null;
  if (Array.isArray(v)) return v.slice(0, 20000).map(x => cleanBackup(x, key, depth + 1));
  const out = {};
  for (const [k, x] of Object.entries(v)) if (!BAD_KEYS.has(k)) out[k.replace(/[<>"'`&]/g, '').slice(0, 200)] = cleanBackup(x, k, depth + 1);
  return out;
}

// ---------- Food ----------
const NUTR = ['kcal', 'p', 'c', 'f', 'fb', 'su', 'sf', 'na'];
const amount = (v, max) => { const n = number(v); return n === undefined || n < 0 ? 0 : Math.min(max, Math.round(n * 100) / 100); };
/** One food, from a database, a backup or the client. Values are per 100 g (or per serving when noG is set). */
export function cleanFood(x) {
  if (!x || typeof x !== 'object') return null;
  const name = String(x.name ?? '').trim().slice(0, 140); if (!name) return null;
  const per = {}; for (const k of NUTR) per[k] = amount(x.per?.[k], k === 'na' ? 1e5 : 3000);
  const portions = (Array.isArray(x.portions) ? x.portions : []).slice(0, 8)
    .map(p => ({ label: String(p?.label ?? '').slice(0, 60), g: amount(p?.g, 10000) })).filter(p => p.label && p.g > 0);
  return { key: safeId(x.key || name), src: safeId(x.src || 'mine'), name, brand: String(x.brand ?? '').slice(0, 80), code: String(x.code ?? '').replace(/\D/g, '').slice(0, 14), noG: x.noG === true, per, portions,
    ...(x.ml === true ? { ml: true } : {}), ...(amount(x.pkg, 20000) > 0 ? { pkg: amount(x.pkg, 20000) } : {}) };
}
/** How much was eaten, in words: "150 g", "2 packages", "1 cup", "2 × 1 large". */
export function amountText(e) {
  const q = Math.round((Number(e.q) || 0) * 100) / 100, u = String(e.unit || '');
  if (!q || !u) return '';
  if (['g', 'ml', 'oz', 'fl oz'].includes(u)) return `${q} ${u}`;
  if (u === '1 package') return `${q} package${q === 1 ? '' : 's'}`;
  return q === 1 ? u : `${q} × ${u}`;
}
export function cleanEntry(x) {
  if (!x || typeof x !== 'object') return null;
  const out = { id: safeId(x.id), meal: ['breakfast', 'lunch', 'dinner', 'snacks'].includes(x.meal) ? x.meal : 'snacks', name: String(x.name ?? 'Food').slice(0, 140), unit: String(x.unit ?? '').slice(0, 60), q: amount(x.q, 10000), g: amount(x.g, 1e5) };
  for (const k of NUTR) out[k] = amount(x[k], k === 'na' ? 1e6 : 30000);
  const food = x.food && cleanFood(x.food); if (food) out.food = food;
  return out;
}
const list = (v, fn, max) => (Array.isArray(v) ? v : []).slice(0, max).map(fn).filter(Boolean);
const targetsOk = t => isObj(t) && ['p', 'c', 'f', 'kcal'].every(k => Number.isFinite(t[k]) && t[k] >= 0 && t[k] < 20000);
function cleanPlan(n) {
  const r = n?.profile;
  if (!isObj(r) || !targetsOk(n.targets) || !isDay(n.startedOn || '')) return null;
  if (!['lose', 'gain', 'maintain'].includes(r.goal) || !['kg', 'cm', 'age'].every(k => Number.isFinite(r[k]) && r[k] > 0)) return null;
  if (!(r.perWeekKg >= 0.2 && r.perWeekKg <= 1)) delete r.perWeekKg;
  if (n.brk && !(targetsOk(n.brk.targets) && isDay(n.brk.from || '') && isDay(n.brk.to || ''))) n.brk = null;
  if (n.custom && !['p', 'share'].every(k => Number.isFinite(n.custom[k]))) n.custom = null;
  if (n.undo && !targetsOk(n.undo.targets)) n.undo = null;
  n.rate = Number.isFinite(n.rate) ? n.rate : 0; n.startKg = Number.isFinite(n.startKg) ? n.startKg : r.kg;
  if (n.after !== 'lose') delete n.after;
  if (!isDay(n.changedOn || '')) n.changedOn = n.startedOn;
  n.reviews = list(n.reviews, v => (isObj(v) && isDay(v.date || '') && Array.isArray(v.lines) ? { ...v, next: targetsOk(v.next?.targets) ? v.next : null, stats: isObj(v.stats) ? v.stats : {} } : null), 60);
  return n;
}

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const isDay = k => /^\d{4}-\d{2}-\d{2}/.test(k);
const datesOnly = o => Object.fromEntries(Object.entries(isObj(o) ? o : {}).filter(([k]) => isDay(k)));
/** A whole backup file: cleaned, with anything that isn't in the expected shape left out. */
export function checkBackup(raw) {
  const b = cleanBackup(raw);
  const out = {};
  if (isObj(b.state)) {
    out.state = b.state;
    for (const [k, lo, hi, or] of [['week', 1, 104, 1], ['restCompound', 10, 900, 150], ['restIsolation', 10, 900, 75], ['checkinDay', 0, 6, null]]) {
      if (out.state[k] === undefined || out.state[k] === null) { delete out.state[k]; continue; }
      const n = Number(out.state[k]);
      out.state[k] = Number.isInteger(n) && n >= lo && n <= hi ? n : or;
    }
    for (const k of ['swaps', 'byProgram', 'rehabPhase', 'consent', 'exUnits']) if (out.state[k] !== undefined && !isObj(out.state[k])) delete out.state[k];
    if (out.state.swaps) for (const [k, s] of Object.entries(out.state.swaps)) if (!isObj(s)) delete out.state.swaps[k];
  }
  if (Array.isArray(b.sessions)) {
    out.sessions = b.sessions.filter(s => isObj(s) && s.id && isDay(s.date || '') && isObj(s.entries)
      && Object.values(s.entries).every(e => isObj(e) && Array.isArray(e.sets) && e.sets.every(isObj)));
    for (const s of out.sessions) {
      s.items = Array.isArray(s.items) ? s.items.filter(isObj) : [];
      for (const e of Object.values(s.entries)) if (!isObj(e.pain)) e.pain = {};
    }
  }
  if (b.checkins) out.checkins = Object.fromEntries(Object.entries(datesOnly(b.checkins)).filter(([, c]) => isObj(c)));
  if (b.nutrition) { const n = cleanPlan(b.nutrition); if (n) out.nutrition = n; }
  if (b.diary) out.diary = Object.fromEntries(Object.entries(datesOnly(b.diary)).map(([k, v]) => [k, list(v, cleanEntry, 100)]).filter(([, v]) => v.length));
  if (isObj(b.foods)) out.foods = {
    mine: list(b.foods.mine, cleanFood, 500), recent: list(b.foods.recent, cleanFood, 40), favs: list(b.foods.favs, cleanFood, 200),
    meals: list(b.foods.meals, m => (isObj(m) && m.name ? { id: safeId(m.id), name: String(m.name).slice(0, 80), items: list(m.items, cleanEntry, 40) } : null), 100),
  };
  if (b.waist) out.waist = datesOnly(b.waist);
  return out;
}
