// Finding foods: the built-in USDA list (works offline), then packaged foods from Open Food Facts when the client asks.
import { cleanFood } from './clean.js?v=16';

let bank = null;
const words = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9%]+/g) || [];
const stem = w => (w.length > 3 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && w.endsWith('oes') ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
const ALIAS = { yoghurt: 'yogurt', hamburger: 'burger', oats: 'oat', porridge: 'oatmeal', courgette: 'zucchini', aubergine: 'eggplant', prawn: 'shrimp', mince: 'ground', coke: 'cola', garbanzo: 'chickpea', capsicum: 'pepper' };
const norm = w => { const s = stem(w); return ALIAS[w] || ALIAS[s] || s; };

export async function loadBank() {
  if (bank) return bank;
  const r = await fetch('library/foods.json'); if (!r.ok) throw new Error('The food list could not be loaded. Check your connection.');
  const d = await r.json();
  bank = d.foods.map(row => ({ row, w: words(row[0]).map(norm) }));
  return bank;
}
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
// The plain version most people mean, shown first when it matches.
const STAPLES = new Set(['Rice, white, cooked, no added fat', 'Rice, brown, cooked, no added fat', 'Egg, whole, boiled or poached', 'Egg, whole, fried with oil', 'Egg, white, cooked, no added fat', 'Chicken breast, baked, broiled, or roasted, skin not eaten, from raw', 'Chicken, broiler or fryers, breast, skinless, boneless, meat only, raw', 'Almonds, unsalted', 'Bread, white', 'Bread, whole wheat', 'Bread, multigrain', 'Milk, whole', 'Milk, reduced fat (2%)', 'Milk, fat free (skim)', 'Fish, salmon, baked or broiled', 'Fish, salmon, Atlantic, farmed, raw', 'Beef, steak, NFS', 'Beef, steak, ribeye, lean and fat eaten', 'Shrimp, baked or broiled', 'Shrimp, cooked, NFS', 'Apple, raw', 'Banana, raw', 'Oats, raw', 'Tofu, extra firm, prepared with nigari', 'Potato, baked, NFS', 'Potato, boiled, NFS', 'Pizza, cheese, from restaurant or fast food, regular crust', 'Cheese, Cheddar', 'Yogurt, Greek, plain, lowfat', 'Yogurt, Greek, plain, whole milk', "Yogurt, Greek, plain, nonfat (Includes foods for USDA's Food Distribution Program)", 'Fish, tuna, canned', 'Lentils, from dried, no added fat', 'Beans, black, mature seeds, cooked, boiled, without salt', 'Butter, NFS', 'Olive oil', 'Peanut butter', 'Beverages, Whey protein powder isolate', 'Beverages, Protein powder whey based', 'Cheese, cottage, lowfat, 1% milkfat', 'Avocado, raw', 'Broccoli, raw', 'Pasta, cooked', 'Oatmeal, regular or quick, made with water, no added fat', 'Coffee, brewed', 'Orange, raw', 'Strawberries, raw', 'Blueberries, raw', 'Carrots, raw', 'Tomatoes, raw', 'Honey', 'Ground turkey, cooked', 'Pork, chop, NFS', 'Hummus, plain', 'Sweet potato, baked, peel eaten, no added fat']);
export async function searchBank(text, limit = 40) {
  const q = words(text).map(norm); if (!q.length) return [];
  const hits = [];
  for (const b of await loadBank()) { const s = rank(q, b.w); if (s !== null) hits.push([STAPLES.has(b.row[0]) ? s - 9 : s, b.row]); }
  return hits.sort((a, b) => a[0] - b[0]).slice(0, limit).map(h => fromRow(h[1]));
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
  const food = cleanFood({ key: 'off-' + p.code, src: 'off', name: name || (brand ? `${brand} product` : ''), brand, code: p.code, per, portions: g ? [{ label: `1 serving (${p.serving_size || g + ' g'})`, g }] : [] });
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
const FIELDS = 'code,product_name,product_name_en,brands,nutriments,serving_size,serving_quantity';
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
