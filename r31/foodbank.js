// Finding foods: the built-in USDA list (works offline), then packaged foods from Open Food Facts when the client asks.
import { cleanFood } from './clean.js';
import { COMMON } from './foodcommon.js';

let bank = null;
const vocab = new Map();
const flat = s => (/[^\x00-\x7f]/.test(s) ? s.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : s);
const words = s => flat(s.toLowerCase()).match(/[a-z0-9%]+/g) || [];
const stem = w => (w.length > 3 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && w.endsWith('oes') ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
const ALIAS = { yoghurt: 'yogurt', hamburger: 'burger', oats: 'oat', porridge: 'oatmeal', courgette: 'zucchini', aubergine: 'eggplant', prawn: 'shrimp', mince: 'ground', coke: 'cola', garbanzo: 'chickpea', capsicum: 'pepper' };
const norm = w => { const s = stem(w); return ALIAS[w] || ALIAS[s] || s; };

const everyday = new Map(); let commonP = null, bankP = null;
const getList = async url => { const r = await fetch(url); if (!r.ok) throw new Error('The food list could not be loaded. Check your connection.'); return (await r.json()).foods; };
const learn = w => { for (const x of w) if (x.length > 3) vocab.set(x, (vocab.get(x) || 0) + 1); };
/** About 140 everyday foods: a small file, so suggestions show at once. */
function loadCommon() {
  return commonP ||= getList('library/foods-common.e96b4bfa.json').then(l => { for (const r of l) { everyday.set(r[0], r); learn(words(r[0]).map(norm)); } COMMON_W.forEach(learn); }).catch(e => { commonP = null; throw e; });
}
/** The full list. It is prepared in short steps so typing and scrolling never freeze. */
export function loadBank() {
  return bankP ||= (async () => {
    const rows = await getList('library/foods.725e24dd.json'), out = [];
    for (let i = 0; i < rows.length; i += 1000) {
      for (const row of rows.slice(i, i + 1000)) { const w = words(row[0]).map(norm); out.push({ row, w }); learn(w); }
      await new Promise(r => setTimeout(r));
    }
    return (bank = out);
  })().catch(e => { bankP = null; throw e; });
}
/** Get the lists ready before the client opens food search. */
export const warmBank = () => loadCommon().then(loadBank).catch(() => {});
const fromRow = r => cleanFood({
  key: 'usda-' + r[0], src: 'usda', name: r[0],
  per: { kcal: r[1], p: r[2], c: r[3], f: r[4], fb: r[5], su: r[6], sf: r[7], na: r[8] },
  portions: r[9] ? r[9].split('|').map(p => { const i = p.lastIndexOf('~'); return { label: p.slice(0, i), g: Number(p.slice(i + 1)) }; }) : [],
});
// Words that make an entry less likely to be the plain food someone typed.
const FUSSY = new Set(['breaded', 'fried', 'canned', 'dehydrated', 'dried', 'powder', 'baby', 'fast', 'restaurant', 'frozen', 'imitation', 'candy', 'candied', 'cookie', 'cake', 'pie', 'bread', 'soup', 'sauce', 'flour', 'chip', 'nectar', 'juice', 'pudding', 'croquette', 'fritter', 'cereal', 'dessert', 'spread', 'topping', 'salad', 'sandwich', 'beverage', 'drink', 'with', 'and', 'lunchmeat', 'deli', 'coated', 'tender', 'patty', 'stuffed', 'creamed', 'roll', 'cracker', 'infant', 'mix', 'substitute', 'giblet', 'bran', 'gum', 'oil']);
export function rank(q, w) {
  let score = 0;
  for (const [n, t] of q.entries()) {
    let at = w.indexOf(t), part = false;
    if (at < 0) { at = w.findIndex(x => x.startsWith(t)); part = true; }
    if (at < 0) return null;
    score += Math.min(at, 6) * 1.2 + (part ? (n === q.length - 1 ? 1.5 : 4) : 0);
  }
  for (const x of w) if (FUSSY.has(x) && !q.includes(x)) score += 2.5;
  return score + w.length * 0.35;
}
const PLAIN = new Set(COMMON.map(c => c.name));
const COMMON_W = COMMON.map(c => words(c.label).map(norm));
const commonFood = c => { const row = everyday.get(c.name); return row && { ...fromRow(row), name: c.label }; };
/** Everyday foods for a meal ('b', 'l', 'd' or 's'), most common first. */
export async function commonFor(meal) { await loadCommon(); return COMMON.filter(c => c.meals.includes(meal)).sort((a, b) => a.meals.indexOf(meal) - b.meals.indexOf(meal)).map(commonFood).filter(Boolean); }

// Small typing slips: swap an unknown word for the closest word in the food list.
function near(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p2 = null, p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i]; let low = i;
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
      low = Math.min(low, c[j]);
    }
    if (low > max) return max + 1;
    p2 = p; p = c;
  }
  return p[b.length];
}
function fix(t) {
  if (t.length < 4 || vocab.has(t)) return t;
  for (const v of vocab.keys()) if (v.startsWith(t)) return t;
  const max = t.length > 6 ? 2 : 1; let best = null;
  for (const [v, n] of vocab) {
    if (v[0] !== t[0]) continue;
    // Someone may still be typing, so also compare with the start of longer words.
    const d = Math.min(near(t, v, max), v.length > t.length ? near(t, v.slice(0, t.length), max) + 0.5 : 9);
    if (d <= max + 0.5 && (!best || d < best.d || (d === best.d && n > best.n))) best = { v, d, n };
  }
  return best ? best.v : t;
}
// For everyday foods only where and how fully the words match counts; ties keep the list's order.
function place(q, w) {
  let s = 0;
  for (const t of q) { let at = w.indexOf(t); if (at < 0) { at = w.findIndex(x => x.startsWith(t)); s += 0.5; } if (at < 0) return null; s += Math.min(at, 2); }
  return s;
}
export const matchWords = text => words(text).map(norm);
/** Everyday foods first under plain names, then the rest of the list. */
export async function searchBank(text, limit = 40) {
  let q = matchWords(text); if (!q.length) return { common: [], all: [] };
  await loadCommon(); q = q.map(fix);
  const common = COMMON.map((c, i) => [place(q, COMMON_W[i]), i]).filter(x => x[0] !== null).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 8).map(x => COMMON[x[1]]);
  // The full list is still on its way: show everyday foods now. The caller searches again when it lands.
  if (!bank) return { common: common.map(commonFood).filter(Boolean), all: [], pending: true };
  const list = bank;
  if (q.join('').length < 2) return { common: common.map(commonFood).filter(Boolean), all: [] };
  const shown = new Set(common.map(c => c.name)), hits = [];
  for (const b of list) { if (shown.has(b.row[0])) continue; const s = rank(q, b.w); if (s !== null) hits.push([PLAIN.has(b.row[0]) ? s - 9 : s, b.row]); }
  return { common: common.map(commonFood).filter(Boolean), all: hits.sort((a, b) => a[0] - b[0]).slice(0, limit).map(x => fromRow(x[1])) };
}

// ---------- Packaged foods (Open Food Facts) ----------
const n = v => { const x = parseFloat(v); return Number.isFinite(x) && x >= 0 ? x : 0; };
export function fromOFF(p) {
  if (!p) return null;
  const t = p.nutriments || {}, name = p.product_name || p.product_name_en || '';
  const brand = String(Array.isArray(p.brands) ? p.brands[0] : p.brands || '').replace(/^\w\w:/, '').split(',')[0].trim();
  const per = { p: n(t.proteins_100g), c: n(t.carbohydrates_100g), f: n(t.fat_100g), fb: n(t.fiber_100g), su: n(t.sugars_100g), sf: n(t['saturated-fat_100g']), na: n(t.sodium_100g) * 1000 };
  per.kcal = n(t['energy-kcal_100g']) || n(t['energy-kj_100g'] ?? t.energy_100g) / 4.184;
  const known = ['energy-kcal_100g', 'energy-kj_100g', 'energy_100g', 'proteins_100g', 'carbohydrates_100g', 'fat_100g'].filter(k => t[k] !== undefined).length;
  if (!per.kcal && (per.p || per.c || per.f)) per.kcal = per.p * 4 + per.c * 4 + per.f * 9;
  const g = n(p.serving_quantity);
  // Drinks list their nutrition per 100 ml, so their amounts are in ml.
  const ml = p.product_quantity_unit ? /^(ml|cl|l)$/i.test(p.product_quantity_unit) : /\d\s*(ml|cl|l|fl\.? ?oz)\b/i.test(`${p.quantity || ''}`) || (!p.quantity && /\d\s*(ml|cl)\b/i.test(p.serving_size || ''));
  const food = cleanFood({ key: 'off-' + p.code, src: 'off', name: name || (brand ? `${brand} product` : ''), brand, code: p.code, per, ml, pkg: n(p.product_quantity), portions: g ? [{ label: `1 serving (${p.serving_size || g + (ml ? ' ml' : ' g')})`, g }] : [] });
  return food && { ...food, incomplete: known < 3 };
}
/** True when calories and macros clearly don't match, which usually means a typing mistake in the database. */
export const looksWrong = x => { const m = x.per.p * 4 + x.per.c * 4 + x.per.f * 9; return x.per.kcal > 900 || (Math.abs(m - x.per.kcal) > 60 && Math.abs(m - x.per.kcal) > x.per.kcal * 0.3); };

async function get(url, ms = 12000) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), ms);
  try { return await fetch(url, { signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); }
  catch { throw new Error(navigator.onLine === false ? 'You are offline. Packaged foods need a connection.' : 'The food database did not answer. Try again in a moment.'); }
  finally { clearTimeout(t); }
}
const FIELDS = 'code,product_name,product_name_en,brands,nutriments,serving_size,serving_quantity,quantity,product_quantity,product_quantity_unit';
export async function searchOnline(text) {
  const r = await get(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(text.slice(0, 80))}&page_size=30&fields=${FIELDS}`);
  if (!r.ok) throw new Error('The food database is busy. Try again in a minute.');
  const d = await r.json();
  return (d.hits || []).map(fromOFF).filter(x => x && !x.incomplete && !looksWrong(x));
}
export async function lookup(code) {
  const c = code.replace(/\D/g, '');
  const r = await get(`https://world.openfoodfacts.org/api/v2/product/${c}.json?fields=${FIELDS}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('The food database is busy. Try again in a minute.');
  const d = await r.json();
  return d.status === 0 || !d.product ? null : fromOFF({ code: c, ...d.product });
}
