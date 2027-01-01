// The Food tab: calorie plan, diary, food search, barcode scanner and the weekly review.
import { store, today, fmtDate, parseDate, isoDate, liftTrend } from './store.js';
import { amountText } from './clean.js';
import * as N from './nutrition.js';
import { searchBank, searchOnline, lookup, looksWrong, commonFor, matchWords, loadBank } from './foodbank.js';
import { foodIcon, iconFor } from './foodicons.js';
import { decode, checksumOk } from './barcode.js';

let X; // helpers from app.js: { h, toast, openSheet, closeSheet, redraw, ICON }
export const initFood = x => { X = x; };
const h = s => X.h(s), $ = id => document.getElementById(id);
const MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snacks', 'Snacks']];
const KEYS = ['kcal', 'p', 'c', 'f', 'fb', 'su', 'sf', 'na'];
const ui = { date: null, meal: 'breakfast', q: '', list: [], online: null, food: null, form: null, step: 1, mac: null, code: '' };
const val = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
const rd = (x, d = 0) => (Math.round((Number(x) || 0) * 10 ** d) / 10 ** d).toLocaleString('en-US');
const units = () => (store.program?.units === 'kg' ? 'kg' : 'lb');
const toKg = v => (units() === 'kg' ? v : v * N.KG), fromKg = v => (units() === 'kg' ? v : v / N.KG);
const day = () => ui.date || today();
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const sum = l => Object.fromEntries(KEYS.map(k => [k, l.reduce((a, x) => a + (Number(x[k]) || 0), 0)]));
const dayName = d => (d === today() ? 'Today' : d === N.addDays(today(), -1) ? 'Yesterday' : fmtDate(d, { weekday: 'short', month: 'short', day: 'numeric' }));
const seg = (k, opts, cur, act = 'nu-set') => `<div class="seg" role="group">${opts.map(([v, l]) => `<button type="button" class="chip ${cur === v ? 'on' : ''}" aria-pressed="${cur === v}" data-act="${act}" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
const field = (l, inner) => `<label class="field"><span>${l}</span>${inner}</label>`;
const numIn = (id, v, ph = '', extra = '') => `<input class="input num" id="${id}" type="number" inputmode="decimal" step="any" min="0" value="${h(v ?? '')}" placeholder="${ph}" ${extra}>`;
// Pick one of a few, with a line explaining the current choice.
const segHint = (k, list, cur) => `${seg(k, list.map(o => [o.k, o.short || o.label]), cur)}<p class="note hint">${list.find(o => o.k === cur)?.hint || ''}</p>`;
// Weekly loss, from 0.5 to 2 lb. Until the client moves it, it sits at a steady rate for their weight.
const paceRange = () => (units() === 'kg' ? { min: 0.25, max: 0.9, step: 0.05 } : { min: 0.5, max: 2, step: 0.1 });
function paceNow(f) {
  const r = paceRange(), w = val(f.weight), v = val(f.perWeek) ?? (w ? w * 0.007 : fromKg(0.45));
  return Math.round(Math.min(r.max, Math.max(r.min, r.min + Math.round((v - r.min) / r.step) * r.step)) * 100) / 100;
}
function paceText(f) {
  const v = paceNow(f), w = val(f.weight), pct = w > 0 ? (v / w) * 100 : null, safe = pct > 1 ? Math.floor(w * 0.1) / 10 : 0;
  return `${pct ? `About ${rd(pct, 1)}% of your weight each week. ` : ''}${pct > 1 ? `Over 1% makes it harder to keep muscle${safe >= paceRange().min ? `, so ${rd(safe, 1)} ${f.u} or less is a better pace for you` : ''}.` : 'The leaner you are, the slower you should go.'}`;
}
const paceField = f => { const r = paceRange(), v = paceNow(f); return `<div class="field pace"><span class="row"><label for="nu-pace">How much to lose each week</label><output class="num" id="pace-out" for="nu-pace">${rd(v, 2)} ${f.u}</output></span>
      <span class="sl"><input type="range" class="glass" id="nu-pace" data-nu="perWeek" min="${r.min}" max="${r.max}" step="${r.step}" value="${v}" style="--at:${(v - r.min) / (r.max - r.min)}" aria-valuetext="${v} ${f.u} a week"></span>
      <span class="row note ends"><span>${r.min} ${f.u}</span><span>${r.max} ${f.u}</span></span><p class="note" id="pace-note">${paceText(f)}</p></div>`; };
function movePace() {
  const i = $('nu-pace'); if (!i) return;
  const f = ui.form, v = paceNow(f), r = paceRange();
  if (Number(i.value) !== v) i.value = v;
  i.style.setProperty('--at', (v - r.min) / (r.max - r.min)); i.setAttribute('aria-valuetext', `${v} ${f.u} a week`);
  $('pace-out').textContent = `${rd(v, 2)} ${f.u}`; $('pace-note').textContent = paceText(f);
}
/** Redraw a sheet without losing the reader's place. */
function sheet(html, from) { const top = document.querySelector('.sheet')?.scrollTop || 0; const was = document.querySelector('.sheet > h2')?.textContent; X.openSheet(html, from); const s = document.querySelector('.sheet'); if (s && was === s.querySelector('h2')?.textContent) s.scrollTop = top; }
function saveDay(d, list) { try { store.saveDay(d, list); return true; } catch { X.toast('This phone is out of storage space for the app'); return false; } }

// ---------- Weekly review ----------
const weightsKg = () => Object.fromEntries(Object.entries(store.checkins).filter(([, c]) => val(c.bw) > 0).map(([d, c]) => [d, toKg(val(c.bw))]));
const totals = () => Object.fromEntries(Object.entries(store.diary).map(([d, l]) => [d, sum(l)]));
function apply(plan, next, date, kg) {
  const undo = { targets: plan.targets, changedOn: plan.changedOn, brk: plan.brk || null, profile: plan.profile, rate: plan.rate, startKg: plan.startKg, startedOn: plan.startedOn, after: plan.after };
  if (next.kind === 'break') return { ...plan, undo, brk: { ...next.brk, targets: next.targets }, changedOn: N.addDays(next.brk.to, 1) };
  const out = { ...plan, undo, targets: next.targets, changedOn: date };
  if (next.kind === 'maintain') Object.assign(out, { profile: { ...plan.profile, goal: 'maintain', goalKg: null, kg: kg || plan.profile.kg }, rate: 0, startKg: kg || plan.startKg, startedOn: date, after: plan.profile.goal === 'lose' ? 'lose' : undefined });
  return out;
}
/** Called after a check-in is saved. Small calorie changes are made straight away and can be undone; bigger ones ask first. */
export function reviewCheckin() {
  const plan = store.nutrition; if (!plan) return false;
  const date = today(), had = (plan.reviews || [])[0];
  if (had?.date === date && had.applied) { reviewSheet(); return true; }
  const c = store.checkins, ratings = Object.keys(c).filter(d => c[d].saved).sort().reverse().map(d => c[d]);
  const r = { date, ...N.review(plan, weightsKg(), totals(), date, ratings, liftTrend(store.sessions, date)) };
  const ask = r.next && (r.next.optional || ['break', 'maintain'].includes(r.next.kind));
  let out = plan;
  r.from = N.targetsOn(plan, date);
  if (r.next && !ask) { out = apply(plan, r.next, date, r.stats.avgKg); r.applied = true; }
  if (ask) r.ask = true;
  store.nutrition = { ...out, reviews: [r, ...(plan.reviews || []).filter(x => x.date !== date)].slice(0, 60) };
  reviewSheet(); return true;
}
function reviewBody(r) {
  const s = r.stats || {}, u = units(), t = r.next?.targets;
  const figs = [
    s.avgKg ? [`Average, ${u}`, rd(fromKg(s.avgKg), 1)] : null,
    s.rate !== null && s.rate !== undefined ? [`${u} per week`, `${s.rate > 0 ? '+' : ''}${rd(fromKg(s.avgKg) * s.rate / 100, 1)}`] : null,
    s.days ? ['kcal a day', rd(s.kcal)] : null,
  ].filter(Boolean);
  const facts = [`Weighed in on ${s.weighIns || 0} of 7 days and logged food on ${s.days || 0}.`];
  if (s.days) facts.push(s.proteinDays >= s.days - 1 ? `Protein was on target on ${s.proteinDays} of ${s.days} logged days. Well done.` : `Protein was on target on ${s.proteinDays} of ${s.days} logged days. Put a protein source in every meal.`);
  if (s.days >= 3 && s.fb < N.fibreFor(s.kcal) * 0.7) facts.push(`Fibre averaged ${rd(s.fb)} g. Aim for about ${N.fibreFor(s.kcal)} g from vegetables, fruit, beans and whole grains.`);
  return `${figs.length ? `<dl class="figs gap">${figs.map(([l, v]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''}
    ${r.lines.map(l => `<p class="say gap">${h(l)}</p>`).join('')}
    ${t ? `<table class="simple gap"><tr><td>${r.applied ? 'New targets' : r.next.kind === 'break' ? 'For the next 7 days' : 'Suggested targets'}</td><td><b>${rd(t.kcal)} kcal</b>${r.from ? `<small>was ${rd(r.from.kcal)}</small>` : ''}</td></tr><tr><td>Protein, carbs, fat</td><td>${t.p}, ${t.c}, ${t.f} g</td></tr></table>` : ''}
    ${facts.map(f => `<p class="note gap">${f}</p>`).join('')}`;
}
function reviewSheet(date) {
  const plan = store.nutrition, r = (plan?.reviews || []).find(x => !date || x.date === date); if (!r) return;
  const latest = r === plan.reviews[0];
  sheet(`<h2>${h(r.title)}</h2><p class="note">Food review, ${fmtDate(r.date)}</p>${reviewBody(r)}
    <div class="stack gap">${latest && r.ask ? `<button type="button" class="btn primary" data-act="nu-accept">${r.next.kind === 'break' ? 'Start the week at maintenance' : 'Use these targets'}</button><button type="button" class="btn" data-act="nu-decline">Keep my current targets</button>`
      : `<button type="button" class="btn primary" data-act="close-sheet">Got it</button>${latest && r.applied && plan.undo ? '<button type="button" class="btn" data-act="nu-undo">Undo this change</button>' : ''}`}</div>`);
}

// ---------- Plan setup ----------
function openSetup() {
  const pl = store.nutrition, pr = pl?.profile, w = Object.entries(weightsKg()).sort().pop()?.[1];
  const kg = w || pr?.kg, inch = pr ? pr.cm / 2.54 : null, u = units();
  ui.step = 1;
  ui.form = {
    goal: pr?.goal || 'lose', pace: pr?.pace || 'steady', perWeek: pr?.goal === 'lose' ? Math.round(fromKg(N.perWeekFor(pr)) * 100) / 100 : '', sex: pr?.sex || '', activity: pr?.activity || 'light', level: pr?.level || 'intermediate', days: String(pr?.days ?? 4),
    age: pr?.age ?? '', weight: kg ? Math.round(fromKg(kg) * 10) / 10 : '', cm: pr ? Math.round(pr.cm) : '', ft: inch ? Math.floor(Math.round(inch) / 12) : '', inch: inch ? Math.round(inch) % 12 : '',
    amount: pr?.goalKg && kg ? Math.max(0, Math.round(Math.abs(fromKg(pr.goalKg - kg)) * 10) / 10) || '' : '', cycle: !!pr?.cycle, care: !!pr?.care, style: pl?.style || 'balanced', u,
  };
  setupSheet();
}
function readProfile() {
  const f = ui.form, w = val(f.weight), a = val(f.amount), age = val(f.age);
  const cm = f.u === 'kg' ? val(f.cm) : val(f.ft) !== null ? val(f.ft) * 30.48 + (val(f.inch) || 0) * 2.54 : null;
  if (!f.sex) return 'Choose male or female. The calorie formula needs it.';
  if (!age || age < 13 || age > 100) return age && age < 13 ? 'This tracker is for ages 13 and up.' : 'Enter your age.';
  if (!cm || cm < 120 || cm > 230) return 'Enter your height.';
  if (!w || toKg(w) < 30 || toKg(w) > 350) return 'Enter your weight.';
  const pr = { goal: f.goal, pace: f.pace, sex: f.sex, age, cm, kg: toKg(w), activity: f.activity, level: f.level, days: Number(f.days), cycle: f.sex === 'f' && f.cycle, care: f.care, goalKg: null };
  if (f.goal === 'lose') pr.perWeekKg = toKg(paceNow(f));
  if (N.limited(pr)) { pr.goal = 'maintain'; return pr; }
  if (f.goal !== 'maintain') {
    if (!a) return `Enter how much you want to ${f.goal}.`;
    pr.goalKg = toKg(f.goal === 'lose' ? w - a : w + a);
    const bad = pr.goalKg <= 0 ? 'low' : N.goalProblem(pr);
    if (bad === 'low') { const least = Math.max(0, Math.floor(fromKg(pr.kg - 18.6 * (cm / 100) ** 2))); return least > 0 ? `That would take you below a healthy weight for your height. The most this app will plan for is ${least} ${f.u}.` : 'You are already near the low end of a healthy weight for your height, so this app won’t plan a loss. Choose maintain or gain.'; }
    if (bad) return bad;
  }
  return pr;
}
function setupSheet() {
  const f = ui.form, u = f.u;
  if (ui.step === 2) return previewSheet();
  const bind = k => `data-nu="${k}"`;
  sheet(`<h2>Your food plan</h2><p class="note">This sets your starting calories. Your weekly check-ins fine-tune them.</p>
    <div class="stack form gap">
      <div class="field"><span>I want to</span>${seg('goal', [['lose', 'Lose'], ['maintain', 'Maintain'], ['gain', 'Gain']], f.goal)}</div>
      ${f.goal === 'maintain' ? '' : `${field(`How much to ${f.goal}, ${u}`, numIn('nu-amount', f.amount, f.goal === 'lose' ? '20' : '10', bind('amount')))}
      ${f.goal === 'lose' ? paceField(f) : `<div class="field"><span>How fast</span>${seg('pace', N.PACES, f.pace)}<p class="note hint">Slower gains add less fat. Newer lifters can gain faster than experienced ones.</p></div>`}`}
      <div class="field"><span>Sex, for the calorie formula</span>${seg('sex', [['m', 'Male'], ['f', 'Female']], f.sex)}</div>
      <div class="two">${field('Age', numIn('nu-age', f.age, '30', bind('age')))}${field(`Weight now, ${u}`, numIn('nu-weight', f.weight, u === 'kg' ? '80' : '175', bind('weight')))}</div>
      ${u === 'kg' ? field('Height, cm', numIn('nu-cm', f.cm, '175', bind('cm'))) : `<div class="two">${field('Height, feet', numIn('nu-ft', f.ft, '5', bind('ft')))}${field('Inches', numIn('nu-in', f.inch, '9', bind('inch')))}</div>`}
      <div class="field"><span>Your day outside the gym</span>${segHint('activity', N.ACTIVITY, f.activity)}</div>
      <div class="field"><span>Lifting days a week</span>${seg('days', ['1', '2', '3', '4', '5', '6'].map(x => [x, x]), f.days)}</div>
      ${f.goal === 'gain' ? `<div class="field"><span>Lifting experience</span>${segHint('level', N.LEVELS, f.level)}</div>` : ''}
      ${f.sex === 'f' ? `<label class="toggle-row"><span>My weight changes with my menstrual cycle<br><span class="note">Reviews then compare weeks further apart.</span></span><input type="checkbox" class="sw" data-nu="cycle" id="nu-cycle" ${f.cycle ? 'checked' : ''}></label>` : ''}
      <label class="toggle-row"><span>One of these applies to me<br><span class="note">Pregnant or breastfeeding, a current or past eating disorder, or diabetes, kidney, heart or another condition a doctor treats.</span></span><input type="checkbox" class="sw" data-nu="care" id="nu-care" ${f.care ? 'checked' : ''}></label>
      ${f.care ? '<p class="say">Please ask your doctor or a dietitian before changing how you eat. This app will only show maintenance calories and won’t adjust them. If counting calories or weighing yourself brings back old habits or worries, it’s fine to skip this part of the app.</p>' : ''}
      <p class="note">What you enter and log is stored on this phone. Scanning a barcode or searching packaged foods sends that barcode or search word to Open Food Facts, with nothing else about you.</p>
      <button type="button" class="btn primary" data-act="nu-next">See my plan</button>
    </div>`);
}
const targetRows = (t, pr) => `<dl class="figs gap"><div><dt>kcal a day</dt><dd>${rd(t.kcal)}</dd></div><div><dt>Protein</dt><dd>${t.p}<small>g</small></dd></div><div><dt>Carbs</dt><dd>${t.c}<small>g</small></dd></div><div><dt>Fat</dt><dd>${t.f}<small>g</small></dd></div></dl>`;
function previewSheet() {
  const pr = ui.form.pr, pl = N.buildPlan(pr, ui.form.style), wks = N.weeksToGoal(pr.kg, pr.goalKg, pl.rate), u = units();
  const perWeek = Math.abs(fromKg(pr.kg) * pl.rate / 100);
  sheet(`<h2>Your food plan</h2><p class="note">Estimated maintenance is ${rd(pl.keep)} kcal a day.</p>
    ${targetRows(pl.targets, pr)}
    <div class="stack gap"><div class="field"><span>Macro split</span>${seg('style', N.STYLES, ui.form.style)}</div>
      ${pr.goalKg ? `<p class="say">${pr.goal === 'lose' ? 'Losing' : 'Gaining'} about ${rd(perWeek, u === 'kg' ? 2 : 1)} ${u} a week, you’d reach ${rd(fromKg(pr.goalKg), 1)} ${u} in about ${wks} weeks${pr.goal === 'lose' && wks > 10 ? ', including a few easier weeks' : ''}.</p>` : '<p class="say">These calories should hold your weight steady.</p>'}
      ${pl.slowed ? '<p class="say">Your chosen pace would need too little food, so the plan goes slower. For a smaller person, 4 to 6 lb (2 to 3 kg) a month is strong progress.</p>' : ''}
      ${N.limited(pr) && !pr.care ? '<p class="say">Under 18, this app only shows maintenance calories. Growing bodies need the fuel, so talk to a parent and a doctor before trying to lose weight.</p>' : ''}
      <p class="note">This is an estimate and can be off by a few hundred calories. Weigh in at least three mornings a week, and your weekly review corrects it.</p>
      <button type="button" class="btn primary" data-act="nu-save">Start this plan</button><button type="button" class="btn" data-act="nu-back">Change my answers</button></div>`);
}
function savePlan() {
  const pr = ui.form.pr, b = N.buildPlan(pr, ui.form.style), old = store.nutrition, d = today();
  store.nutrition = { profile: pr, targets: b.targets, style: ui.form.style, custom: null, rate: b.rate, keep: b.keep, startedOn: d, changedOn: d, startKg: pr.kg, brk: null, undo: null, reviews: old?.reviews || [] };
  if (!val(store.checkins[d]?.bw)) store.setCheckin(d, { bw: val(ui.form.weight) });
  ui.form = null; X.closeSheet(); X.toast('Food plan started'); X.redraw();
}
function macroSheet() {
  const pl = store.nutrition, m = ui.mac, k = N.kcalOf(m), s = N.split(pl.targets.kcal, pl.profile, pl.style);
  const min = { ...N.minimums(pl.profile), f: N.fatMin(pl.profile, k, pl.style) }, floor = N.floorFor(pl.profile), warn = [];
  if (m.f < min.f) warn.push(`Fat under ${min.f} g a day for long can affect hormones and health.`);
  if (m.c < min.c) warn.push(`Carbs under ${min.c} g can make training feel harder.`);
  if (m.p < Math.round(s.p * 0.7)) warn.push(`Protein is well below the ${s.p} g suggested for keeping muscle.`);
  sheet(`<h2>Your macros</h2><p class="note">Set your own grams. Weekly reviews keep your protein and fat balance when they change calories.</p>
    <div class="three gap">${[['p', 'Protein, g'], ['c', 'Carbs, g'], ['f', 'Fat, g']].map(([x, l]) => field(l, numIn('mac-' + x, m[x], '', `data-mac="${x}"`))).join('')}</div>
    <p class="mac-t gap" id="mac-total">${rd(k)} kcal<small>target now ${rd(pl.targets.kcal)}</small></p>
    <div id="mac-warn">${warn.map(w => `<p class="note">${w}</p>`).join('')}${k < floor ? `<p class="say stop">The lowest this app will save for you is ${rd(floor)} kcal. For anything lower, work with a dietitian or doctor.</p>` : ''}</div>
    <div class="stack gap"><div class="field"><span>Or use a suggested split</span>${seg('mstyle', N.STYLES, pl.custom ? '' : pl.style, 'nu-style')}</div>
    <button type="button" class="btn primary" data-act="nu-macsave">Save macros</button></div>`);
}

// ---------- The tab ----------
// Four rings around one centre. Calories outside, then the macros from the biggest target in grams to the smallest.
function rings(s, T) {
  const macros = [['c', 'Carbs'], ['p', 'Protein'], ['f', 'Fat']].sort((a, b) => T[b[0]] - T[a[0]]);
  const all = [['kcal', 'Calories'], ...macros], unit = k => (k === 'kcal' ? 'kcal' : 'g');
  const diff = (v, t) => { const x = Math.round(t) - Math.round(v); return x === 0 ? 'done' : x > 0 ? `${rd(x)} left` : `${rd(-x)} over`; };
  const row = (k, l, v, t) => `<li class="r-${k}"><p><span>${l}</span><span class="num muted">${diff(v, t)}</span></p><p class="num"><b>${rd(v)}</b> / ${rd(t)} ${unit(k)}</p></li>`;
  return `<div class="rings"><svg viewBox="0 0 200 200" aria-hidden="true">${all.map(([k], i) => {
    const r = 89.5 - i * 22.5, len = 2 * Math.PI * r, part = T[k] > 0 ? Math.min(1, Math.max(0, s[k] / T[k])) : 0;
    return `<g class="r-${k}"><circle class="trk" cx="100" cy="100" r="${r}"/>${part > 0.004 ? `<circle class="arc" cx="100" cy="100" r="${r}" stroke-dasharray="${(part * len).toFixed(1)} ${len.toFixed(1)}"/>` : ''}</g>`; }).join('')}</svg>
    <ul class="ring-key">${all.map(([k, l]) => row(k, l, s[k], T[k])).join('')}${row('fb', 'Fibre', s.fb, N.fibreFor(T.kcal))}</ul></div>`;
}
export function foodView() {
  const plan = store.nutrition;
  if (!plan) return `<h1>Food</h1><p class="lede">Set your goal, log what you eat, and get your calories adjusted each week.</p>
    <section class="box hero"><h2 class="big">Set up<br>your plan</h2><p class="lede gap">Choose to lose, gain or maintain. You’ll get daily calories and macros, and your weekly check-in keeps them on track.</p><button type="button" class="btn primary" data-act="nu-setup">Set up my food plan</button></section>
    <section class="sec"><h2>How it works</h2><div class="rows small"><p>Log food by searching, scanning a barcode or typing it in.</p><p>Weigh yourself at least three mornings a week, after the toilet and before eating.</p><p>At each weekly check-in, the app compares your weight trend with what you ate and changes your calories only when needed.</p></div></section>`;
  const d = day(), diary = store.diary, list = diary[d] || [], T = N.targetsOn(plan, d), s = sum(list), left = T.kcal - s.kcal, isToday = d === today();
  const yest = diary[N.addDays(d, -1)] || [], last = (plan.reviews || [])[0], bw = store.checkins[d]?.bw, u = units(), pr = plan.profile;
  const week = Array.from({ length: 7 }, (_, i) => N.addDays(d, i - 6)).map(x => ({ x, k: sum(diary[x] || []).kcal, t: N.targetsOn(plan, x).kcal }));
  const top = Math.max(...week.map(w => Math.max(w.k, w.t))) * 1.05, logged = week.filter(w => w.k), avg = logged.length ? logged.reduce((a, w) => a + w.k, 0) / logged.length : null;
  const ew = isToday ? Array.from({ length: 7 }, (_, i) => N.addDays(d, -i)).filter(x => val(store.checkins[x]?.bw)).length : 0;
  return `
    <div class="datebar"><button type="button" class="icon-btn" data-act="fd-day" data-d="-1" aria-label="Previous day">${X.ICON.left}</button><h1>${dayName(d)}</h1>
      <button type="button" class="icon-btn" data-act="fd-day" data-d="1" aria-label="Next day" ${isToday ? 'disabled' : ''}>${X.ICON.right}</button></div>
    ${last?.ask ? `<section class="box now row"><div><h2>${h(last.title)}</h2><p class="note">Your review has a suggestion for you.</p></div><button type="button" class="btn primary small" data-act="nu-review">Open</button></section>` : ''}
    <section class="box hero cal">
      ${rings(s, T)}
      <div class="two"><button type="button" class="btn primary" data-act="fd-add" data-meal="${mealNow()}">Add food</button><button type="button" class="btn" data-act="fd-scan" data-meal="${mealNow()}">Scan barcode</button></div>
      ${plan.brk && d >= plan.brk.from && d <= plan.brk.to ? '<p class="note">Planned week at maintenance.</p>' : ''}
    </section>
    ${MEALS.map(([k, l]) => { const it = list.filter(x => x.meal === k), y = yest.some(x => x.meal === k); return `<section class="sec meal"><div class="row"><h2>${l}</h2>${it.length ? `<span class="num note">${rd(sum(it).kcal)} kcal</span>` : ''}</div>
      ${it.map(x => `<button type="button" class="item" data-act="fd-edit" data-id="${h(x.id)}">${foodIcon(x.name)}<span>${h(x.name)}<br><span class="note num">${amountText(x) ? `${h(amountText(x))}, ` : ''}P ${rd(x.p)}, C ${rd(x.c)}, F ${rd(x.f)}</span></span><span class="end">${rd(x.kcal)}</span></button>`).join('')}
      <div class="links"><button type="button" class="link" data-act="fd-add" data-meal="${k}">Add food</button>${it.length ? `<button type="button" class="link quiet" data-act="fd-savemeal" data-meal="${k}">Save as a meal</button>` : y ? `<button type="button" class="link quiet" data-act="fd-copy" data-meal="${k}">Copy yesterday</button>` : ''}</div></section>`; }).join('')}
    <section class="sec"><h2>Morning weight</h2><div class="sec-body"><div class="row"><input class="input num" id="fd-bw" type="number" inputmode="decimal" step="0.1" aria-label="Bodyweight, ${u}" placeholder="Bodyweight, ${u}" value="${h(bw ?? '')}"><button type="button" class="btn small" data-act="fd-weigh">Save</button></div>
      <p class="note gap">${isToday ? `${ew} of the last 7 days logged. ` : ''}At least three a week, after the toilet and before eating. Day-to-day swings of 1 to 2% are normal.</p></div></section>
    <section class="sec"><h2>Last 7 days</h2><div class="sec-body"><div class="kbars" role="img" aria-label="Calories per day: ${week.map(w => `${fmtDate(w.x, { weekday: 'short' })} ${rd(w.k)}`).join(', ')}">${week.map(w => `<div><b><i class="${w.k > w.t * 1.05 ? 'over' : ''}" style="height:${(w.k / top) * 100}%"></i><u style="bottom:${(w.t / top) * 100}%"></u></b><span>${fmtDate(w.x, { weekday: 'narrow' })}</span></div>`).join('')}</div>
      <p class="note gap">${avg ? `Average ${rd(avg)} kcal over ${logged.length} logged ${logged.length === 1 ? 'day' : 'days'}. ` : ''}The green line is your target. Your week’s average matters more than any single day, so you can move up to a fifth of a day’s calories to another day.</p></div></section>
    <section class="sec"><h2>My plan</h2><div class="rows">
      <div class="row"><div>${pr.goal === 'maintain' ? 'Maintain my weight' : `${pr.goal === 'lose' ? 'Lose' : 'Gain'} to ${rd(fromKg(pr.goalKg), 1)} ${u}`}<p class="note num">${rd(plan.targets.kcal)} kcal, P ${plan.targets.p}, C ${plan.targets.c}, F ${plan.targets.f}</p></div><button type="button" class="link" data-act="nu-setup">Change goal</button></div>
      <div class="row"><div>Macros<p class="note">${plan.custom ? 'Your own numbers' : N.STYLES.find(x => x[0] === plan.style)?.[1] || ''}</p></div><button type="button" class="link" data-act="nu-macros">Customize</button></div>
      <div class="row"><div>Weekly review<p class="note">${last ? `${h(last.title)}, ${fmtDate(last.date)}` : 'Comes with your weekly check-in'}</p></div>${last ? '<button type="button" class="link" data-act="nu-review">Open</button>' : '<button type="button" class="link" data-act="ci-now">Check in now</button>'}</div>
      <p class="note">Drink about ${rd(N.waterFor(pr), 1)} litres of fluid a day, more when you sweat a lot.</p>
      <p class="note">General guidance for healthy adults, not medical advice. If you feel faint, are often ill, lose your period, or food is on your mind all day, stop cutting calories and see a doctor.</p>
    </div></section>
    <p class="note src">Built-in foods: USDA FoodData Central. Packaged foods: <a class="link" href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer">Open Food Facts</a>, under the Open Database License.</p>`;
}
const mealNow = () => { const x = new Date().getHours(); return x < 11 ? 'breakfast' : x < 16 ? 'lunch' : x < 21 ? 'dinner' : 'snacks'; };

// ---------- Finding a food ----------
const foodRow = (x, i) => { const p = x.noG ? { label: '1 serving', g: 100 } : x.portions[0] || { label: '100 g', g: 100 }; return `<button type="button" class="item" data-act="fd-pick" data-i="${i}">${foodIcon(x.name)}<span>${h(x.name)}<br><span class="note">${x.brand ? h(x.brand) + ', ' : ''}${h(p.label)}</span></span><span class="end">${rd(x.per.kcal * p.g / 100)}<br><span class="note">kcal</span></span></button>`; };
function addSheet(meal) {
  if (meal) ui.meal = meal;
  ui.q = ''; ui.online = null;
  X.openSheet(`<h2>Add food</h2><p class="note">${MEALS.find(m => m[0] === ui.meal)[1]}, ${dayName(day()).toLowerCase()}</p>
    <input class="input gap" id="fd-q" type="search" enterkeyhint="search" autocomplete="off" aria-label="Search foods" placeholder="Search 12,600 foods">
    <div class="three gap"><button type="button" class="btn small" data-act="fd-scan">Scan</button><button type="button" class="btn small" data-act="fd-quick">Quick add</button><button type="button" class="btn small" data-act="fd-new">New food</button></div>
    <div id="fd-list" class="gap">${homeList()}</div>`);
  const m = ui.meal;
  commonFor({ breakfast: 'b', lunch: 'l', dinner: 'd', snacks: 's' }[m]).then(l => { ui.common = { m, l }; if (ui.meal === m && !ui.q && $('fd-list')) $('fd-list').innerHTML = homeList(); }).catch(() => {});
}
const known = () => { const f = store.foods; return [...f.recent, ...f.favs, ...f.mine].filter((x, i, l) => l.findIndex(y => y.key === x.key) === i); };
// How often, and how lately, each food was logged in the last four weeks. This meal counts most.
function habits(meal) {
  const score = {}, t = today(), diary = store.diary;
  for (let i = 0; i < 28; i++) for (const e of diary[N.addDays(t, -i)] || []) score[e.name] = (score[e.name] || 0) + (e.meal === meal ? 1 : 0.15) * (1 - i / 40);
  return score;
}
const logName = x => (x.brand && !x.name.toLowerCase().includes(x.brand.toLowerCase()) ? `${x.name}, ${x.brand}` : x.name);
// Builds headed groups while keeping ui.list in the same order as the rows on screen.
function groups(parts) {
  ui.list = []; let out = '';
  for (const [title, list, extra = ''] of parts) { if (list.length) out += `<h3 class="gap">${title}</h3>${list.map(x => foodRow(x, ui.list.push(x) - 1)).join('')}`; out += extra; }
  return out;
}
function homeList() {
  const f = store.foods, score = habits(ui.meal), seen = new Set();
  const fresh = l => l.filter(x => !seen.has(x.key) && seen.add(x.key));
  const usual = fresh(known().filter(x => score[logName(x)] >= 0.5).sort((a, b) => score[logName(b)] - score[logName(a)]).slice(0, 5));
  // One of each kind, so the list isn't five sorts of egg.
  const kinds = new Set(usual.map(x => iconFor(x.name)));
  const ideas = (ui.common?.m === ui.meal ? ui.common.l : []).filter(x => !seen.has(x.key) && !kinds.has(iconFor(x.name)) && kinds.add(iconFor(x.name)));
  const tips = [...usual, ...ideas.slice(0, 8 - usual.length)];
  const meals = f.meals.length ? `<h3 class="gap">Saved meals</h3>${f.meals.map(m => `<button type="button" class="item" data-act="fd-usemeal" data-id="${h(m.id)}">${foodIcon(m.items[0]?.name)}<span>${h(m.name)}<br><span class="note">${m.items.length} foods</span></span><span class="end">${rd(sum(m.items).kcal)}<br><span class="note">kcal</span></span></button>`).join('')}` : '';
  tips.forEach(x => seen.add(x.key));
  return groups([[ui.meal === 'snacks' ? 'Snack suggestions' : `Suggested for ${ui.meal}`, tips, meals], ['Favourites', fresh(f.favs)], ['Recent', fresh(f.recent)], ['My foods', fresh(f.mine)]]) || '<p class="empty">Loading suggestions…</p>';
}
async function runSearch(q) {
  const el = $('fd-list'); ui.q = q; if (!el) return;
  if (!q.trim()) { el.innerHTML = homeList(); return; }
  let res;
  try { res = await searchBank(q); } catch (e) { if (ui.q === q) el.innerHTML = `<p class="empty">${h(e.message)}</p>`; return; }
  if (ui.q !== q || !$('fd-list')) return;
  let wait = '';
  if (res.pending) { wait = '<p class="note gap" id="fd-wait">Loading more foods…</p>'; loadBank().then(() => { if (ui.q === q) runSearch(q); }, e => { const w = $('fd-wait'); if (w && ui.q === q) w.textContent = e.message; }); }
  const w = matchWords(q), score = habits(ui.meal);
  const own = !w.length ? [] : known().filter(x => { const n = matchWords(`${x.name} ${x.brand || ''}`); return w.every(t => n.some(y => y.startsWith(t))); }).sort((a, b) => (score[logName(b)] || 0) - (score[logName(a)] || 0)).slice(0, 6);
  const on = ui.online?.q === q ? ui.online : null, has = new Set(own.map(x => x.key)), rest = l => l.filter(x => !has.has(x.key));
  const web = q.trim().length < 3 ? '' : on ? (on.list.length ? '' : '<p class="note gap">No packaged foods matched.</p>') : '<button type="button" class="btn gap" data-act="fd-online">Search packaged foods online</button>';
  const top = [['Your foods', own], ['Common foods', rest(res.common)]], all = ['All foods', rest(res.all)];
  const html = groups(on?.list.length ? [['Packaged foods', rest(on.list)], ...top, all] : [...top, ['', [], web], all]);
  el.innerHTML = ui.list.length || wait ? html + wait : `<p class="empty">Nothing matches yet. Try fewer words, search packaged foods, or add it as a new food.</p>${web}`;
}
async function goOnline(btn) {
  const q = ui.q; btn.disabled = true; btn.textContent = 'Searching…';
  try { ui.online = { q, list: await searchOnline(q) }; } catch (e) { X.toast(e.message); }
  if (ui.q === q) runSearch(q);
}

// ---------- One food ----------
const VOLUME = [[/^([\d.]+)\s*fl oz\b(?!.*with ice)/i, 29.574], [/^([\d.]+)\s*cups?\b/i, 236.59], [/^([\d.]+)\s*(?:tbsp|tablespoons?)\b/i, 14.787], [/^([\d.]+)\s*(?:tsp|teaspoons?)\b/i, 4.929]];
/** Grams in one ml, worked out from a cup or spoon portion. Null when the food has none. */
function density(x) {
  if (x.ml) return 1;
  for (const [re, ml] of VOLUME) for (const p of x.portions) { const m = /yields/i.test(p.label) ? null : p.label.match(re), d = m && p.g / (Number(m[1]) * ml); if (d > 0.02 && d < 2) return d; }
  return null;
}
const isDrink = x => x.ml || x.portions.some(p => /fl oz/i.test(p.label) && !/guideline/i.test(p.label));
const packOf = x => x.pkg || x.portions.find(p => /^1 (package|packet|container|bottle|can|bag|box)\b/i.test(p.label) && !/yields/i.test(p.label))?.g || 0;
/** Every way to measure this food: k is the toggle it sits under, g the grams (or ml for drinks) in one. */
function unitsOf(x) {
  if (x.noG) return [{ k: 'sv', label: '1 serving', g: 100 }];
  const d = density(x) || 1;
  return [...x.portions.map(p => ({ k: 'sv', ...p })), { k: 'g', label: 'g', g: 1 }, { k: 'pk', label: '1 package', g: packOf(x) },
    isDrink(x) ? { k: 'oz', label: 'fl oz', g: 29.574 * d } : { k: 'oz', label: 'oz', g: 28.35 }, { k: 'ml', label: 'ml', g: d }];
}
function unitPicker(x) {
  const all = unitsOf(x), cur = all[ui.unit], sv = all.filter(o => o.k === 'sv');
  if (x.noG) return `<p class="note gap">Logged by the serving, because its weight isn’t known.${x.src === 'mine' ? ' Edit this food to add a serving size, and you can use g, oz or ml.' : ''}</p>`;
  const kinds = [...(sv.length ? [['sv', 'Serving']] : []), ['g', 'g'], ['pk', 'Package'], ['oz', isDrink(x) ? 'fl oz' : 'oz'], ['ml', 'ml']];
  const base = x.ml ? 'ml' : 'g';
  return `<div class="field gap"><span>Measured in</span>${seg('kind', kinds, cur.k, 'fd-kind').replace('class="seg"', 'class="seg kinds"')}</div>
    ${cur.k === 'sv' ? (sv.length > 1 ? `<div class="opts" role="group" aria-label="Serving size">${sv.map((o, i) => `<button type="button" class="chip ${i === ui.unit ? 'on' : ''}" aria-pressed="${i === ui.unit}" data-act="fd-portion" data-i="${i}">${h(o.label)}</button>`).join('')}</div>` : `<p class="note hint">${h(sv[0].label)}</p>`) : ''}
    ${cur.k === 'pk' ? `<div class="gap">${field(`One whole package, in ${base}. It’s printed on the front of the pack.`, numIn('fd-pkg', cur.g ? Math.round(cur.g * 10) / 10 : ''))}</div>` : ''}
    ${cur.k === 'ml' && !density(x) ? '<p class="note hint">This food has no volume listed, so 1 ml is counted as 1 g. Grams will be more accurate.</p>' : ''}
    ${cur.k === 'g' && x.ml ? '<p class="note hint">This drink is listed by volume, so 1 g is counted as 1 ml.</p>' : ''}`;
}
/** Changes the unit and carries the amount over, so switching units doesn't change what was eaten. */
function pickUnit(i) {
  const all = unitsOf(ui.food), g = (Number(ui.qty) || 0) * all[ui.unit].g, n = all[i]; ui.unit = i;
  ui.qty = n.k === 'sv' || n.k === 'pk' ? 1 : n.k === 'oz' ? Math.round(g / n.g * 10) / 10 || 1 : Math.round(g / n.g) || 100;
  foodSheet();
}
function openFood(x, from) {
  const last = store.foods.recent.find(r => r.key === x.key); ui.edit = null; if (!x.pkg && last?.pkg) x = { ...x, pkg: last.pkg }; ui.food = x; ui.unit = 0; ui.qty = unitsOf(x)[0].label === 'g' ? 100 : 1;
  if (last?.last) { const i = unitsOf(x).findIndex(o => o.label === last.last.unit); if (i >= 0) { ui.unit = i; ui.qty = last.last.q; } }
  foodSheet(from);
}
const amountOf = () => { const x = ui.food, g = (Number(ui.qty) || 0) * unitsOf(x)[ui.unit].g; return { g, ...Object.fromEntries(KEYS.map(k => [k, x.per[k] * g / 100])) }; };
const facts = n => `<table class="simple facts"><tr><td><b>Calories</b></td><td><b>${rd(n.kcal)}</b></td></tr>${[['Protein', 'p', 1, 'g'], ['Carbs', 'c', 1, 'g'], ['Fibre', 'fb', 1, 'g'], ['Sugars', 'su', 1, 'g'], ['Fat', 'f', 1, 'g'], ['Saturated fat', 'sf', 1, 'g'], ['Sodium', 'na', 0, 'mg']].map(([l, k, d, u]) => `<tr><td>${['fb', 'su', 'sf'].includes(k) ? `<span class="sub">${l}</span>` : l}</td><td>${rd(n[k], d)} ${u}</td></tr>`).join('')}</table>`;
function foodSheet(from) {
  const x = ui.food, fav = store.foods.favs.some(f => f.key === x.key);
  sheet(`<div class="fhead">${foodIcon(x.name)}<div><h2 class="fname">${h(x.name)}</h2><p class="note">${x.brand ? h(x.brand) : x.src === 'usda' ? 'USDA food list' : 'My food'}</p></div></div>
    ${x.incomplete ? '<p class="say gap">Some nutrition values are missing for this product. Check it against the label.</p>' : looksWrong(x) ? '<p class="say gap">These calories and macros don’t add up. Check them against the label.</p>' : ''}
    ${unitPicker(x)}
    <div class="gap">${field({ sv: 'How many servings', pk: 'How many packages' }[unitsOf(x)[ui.unit].k] || `Amount, ${unitsOf(x)[ui.unit].label}`, numIn('fd-qty', ui.qty))}</div>
    <div class="field gap"><span>Meal</span>${seg('meal', MEALS, ui.meal, 'fd-meal')}</div>
    <h3 class="gap">Nutrition</h3><div id="fd-facts">${facts(amountOf())}</div>
    <div class="stack gap">${ui.edit ? '<button type="button" class="btn primary" data-act="fd-esave">Save</button><button type="button" class="btn danger" data-act="fd-del">Delete from diary</button></div>' : `<button type="button" class="btn primary" data-act="fd-log">Add to diary</button>
      <button type="button" class="btn" data-act="fd-fav">${fav ? 'Remove from favourites' : 'Add to favourites'}</button>
      ${x.src === 'off' ? '<button type="button" class="btn" data-act="fd-fix">Correct these numbers</button>' : x.src === 'mine' ? '<button type="button" class="btn" data-act="fd-fix">Edit this food</button><button type="button" class="btn danger" data-act="fd-delmine" data-hold="Keep holding to delete this food">Hold to delete this food</button>' : ''}</div>`}`, from);
}
const needs = () => (Number(ui.qty) > 0 && unitsOf(ui.food)[ui.unit].k === 'pk' ? 'Enter the size of one package' : 'Enter an amount');
function logFood() {
  const x = ui.food, a = amountOf(); if (!(a.g > 0)) return X.toast(needs());
  const u = unitsOf(x)[ui.unit], d = day();
  const e = { id: uid(), meal: ui.meal, name: logName(x), unit: u.label, q: Number(ui.qty), g: Math.round(a.g * 10) / 10 };
  for (const k of KEYS) e[k] = Math.round(a[k] * 10) / 10;
  if (!saveDay(d, [...(store.diary[d] || []), e])) return;
  const { incomplete, ...keep } = x;
  store.patchFoods({ recent: [{ ...keep, last: { unit: u.label, q: Number(ui.qty) } }, ...store.foods.recent.filter(r => r.key !== x.key)].slice(0, 30) });
  X.closeSheet(); X.toast(`Added, ${rd(a.kcal)} kcal`); X.redraw();
}
function editSheet(id) {
  const e = (store.diary[day()] || []).find(x => x.id === id); if (!e) return;
  ui.edit = e; ui.meal = e.meal;
  if (e.unit && e.q > 0 && e.g > 0) {
    // The food itself if it's still on the phone, or else rebuilt from the diary line.
    const by = e.unit === '1 serving' && Math.abs(e.g - e.q * 100) < 0.1;
    let x = known().find(k => logName(k) === e.name) || { key: `entry-${e.id}`, src: 'diary', name: e.name, brand: '', noG: by, per: Object.fromEntries(KEYS.map(k => [k, (e[k] || 0) * 100 / e.g])), portions: [], ...(e.unit === '1 package' ? { pkg: e.g / e.q } : {}) };
    let i = unitsOf(x).findIndex(o => o.label === e.unit);
    if (i < 0) { x = { ...x, noG: false, portions: [{ label: e.unit, g: e.g / e.q }, ...x.portions] }; i = 0; }
    ui.food = x; ui.unit = i; ui.qty = e.q; return foodSheet();
  }
  X.openSheet(`<h2 class="fname">${h(e.name)}</h2><p class="note">${e.unit ? h(e.unit) : 'Quick add'}</p>
    ${e.q > 0 ? `<div class="gap">${field('Amount', numIn('fd-eq', e.q))}</div>` : ''}
    <div class="field gap"><span>Meal</span>${seg('meal', MEALS, ui.meal, 'fd-meal')}</div>
    <div id="fd-facts" class="gap">${facts(e)}</div>
    <div class="stack gap"><button type="button" class="btn primary" data-act="fd-esave">Save</button><button type="button" class="btn danger" data-act="fd-del">Delete from diary</button></div>`);
}
const scaled = q => { const e = ui.edit, k = e.q > 0 ? q / e.q : 1; return { ...e, q, g: e.g * k, ...Object.fromEntries(KEYS.map(n => [n, Math.round((e[n] || 0) * k * 10) / 10])) }; };

function newFood(code = '', from = null) {
  ui.code = code; ui.fix = from?.src === 'mine' ? from.key : null; ui.nfU = from?.ml ? 'ml' : 'g'; const s = from?.portions?.[0]?.g || 100, v = k => (from ? Math.round(from.per[k] * s / 10) / 10 : '');
  X.openSheet(`<h2>${ui.fix ? 'Edit food' : 'New food'}</h2><p class="note">${code ? `Barcode ${h(code)}. Copy the numbers from the label once, and scanning it will find them next time.` : 'Copy the numbers from the nutrition label.'}</p>
    <div class="stack form gap">${field('Name', `<input class="input" id="nf-name" autocomplete="off" maxlength="120" value="${h(from?.name || '')}">`)}${field('Brand, optional', `<input class="input" id="nf-brand" autocomplete="off" maxlength="80" value="${h(from?.brand || '')}">`)}
      <div class="field"><span>Sizes on the label are in</span>${seg('nfu', [['g', 'g'], ['oz', 'oz'], ['ml', 'ml']], ui.nfU, 'fd-nfu')}</div>
      <div class="two">${field('One serving', numIn('nf-g', from && !from.noG ? Math.round(s * 100) / 100 : ''))}${field('Whole package, optional', numIn('nf-pk', from?.pkg || ''))}</div>
      <p class="note">Leave the serving size empty if you don’t know it.</p>
      <p class="note">Per serving:</p>
      <div class="two">${[['kcal', 'Calories'], ['p', 'Protein, g'], ['c', 'Carbs, g'], ['f', 'Fat, g'], ['fb', 'Fibre, g'], ['su', 'Sugars, g'], ['sf', 'Saturated fat, g'], ['na', 'Sodium, mg']].map(([k, l]) => field(l, numIn('nf-' + k, v(k)))).join('')}</div>
      <button type="button" class="btn primary" data-act="fd-savenew">Save food</button></div>`);
}
function saveNew() {
  const to = ui.nfU === 'oz' ? 28.35 : 1, sv = val($('nf-g').value), pk = val($('nf-pk').value);
  const name = $('nf-name').value.trim(), g = sv * to, raw = Object.fromEntries(KEYS.map(k => [k, val($('nf-' + k).value) || 0]));
  if (!name) return X.toast('Give the food a name');
  if (!raw.kcal) raw.kcal = raw.p * 4 + raw.c * 4 + raw.f * 9;
  if (!raw.kcal && !raw.na) return X.toast('Enter the calories or macros');
  const s = g > 0 ? g : 100, x = { key: ui.fix || `mine-${uid()}`, src: 'mine', name, brand: $('nf-brand').value.trim(), code: ui.code, noG: !(g > 0), per: Object.fromEntries(KEYS.map(k => [k, raw[k] * 100 / s])), ml: ui.nfU === 'ml' && g > 0, ...(pk > 0 ? { pkg: pk * to } : {}), portions: g > 0 ? [{ label: `1 serving (${sv} ${ui.nfU})`, g }] : [] };
  const f = store.foods, swap = l => l.map(m => (m.key === x.key ? x : m));
  store.patchFoods({ mine: [x, ...f.mine.filter(m => m.key !== x.key && (!ui.code || m.code !== ui.code))], recent: swap(f.recent), favs: swap(f.favs) });
  X.toast('Food saved'); openFood(x);
}
function quickSheet() {
  X.openSheet(`<h2>Quick add</h2><p class="note">For meals out or a rough guess. When you’re not sure, guess a little high.</p>
    <div class="stack form gap">${field('Name', '<input class="input" id="qa-name" autocomplete="off" maxlength="120" placeholder="Dinner out">')}${field('Calories', numIn('qa-kcal', ''))}
      <div class="three">${[['p', 'Protein, g'], ['c', 'Carbs, g'], ['f', 'Fat, g']].map(([k, l]) => field(l, numIn('qa-' + k, ''))).join('')}</div>
      <button type="button" class="btn primary" data-act="fd-quicksave">Add to diary</button></div>`);
}

// ---------- Scanner ----------
let cam = null;
function stopCam() { if (!cam) return; clearTimeout(cam.t); cam.stream?.getTracks().forEach(t => t.stop()); cam = null; }
document.addEventListener('visibilitychange', () => { if (document.hidden && cam) { stopCam(); X.closeSheet(); } });
async function scanSheet() {
  stopCam();
  X.openSheet(`<h2>Scan barcode</h2><p class="note" id="sc-msg">Hold the barcode inside the frame, about a hand’s width away.</p>
    <div class="cam gap"><video id="sc-video" playsinline muted autoplay></video><div class="cam-box"></div></div>
    <div class="stack gap"><label class="btn">Use a photo instead<input type="file" accept="image/*" id="sc-photo" hidden></label>
      <div class="row"><input class="input num" id="sc-code" inputmode="numeric" autocomplete="off" aria-label="Barcode number" placeholder="Or type the number"><button type="button" class="btn small" data-act="fd-code">Look up</button></div></div>`);
  const mine = cam = { stream: null, t: 0 }, msg = t => { if ($('sc-msg')) $('sc-msg').textContent = t; };
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('none');
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
    if (cam !== mine || !$('sc-video')) { s.getTracks().forEach(t => t.stop()); return; }
    mine.stream = s; const v = $('sc-video'); v.srcObject = s; await v.play().catch(() => {});
    const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
    let prev = null;
    const tick = () => {
      if (cam !== mine) return;
      if (!v.isConnected) { stopCam(); return; }
      if (v.videoWidth) {
        const k = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight)); cv.width = Math.round(v.videoWidth * k); cv.height = Math.round(v.videoHeight * k);
        cx.drawImage(v, 0, 0, cv.width, cv.height);
        const c = decode(cx.getImageData(0, 0, cv.width, cv.height));
        if (c && c === prev) { navigator.vibrate?.(60); found(c); return; }
        if (c) prev = c;
      }
      mine.t = setTimeout(tick, 90);
    };
    tick();
  } catch (e) {
    if (cam === mine) cam = null;
    document.querySelector('.cam')?.remove();
    msg(e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for this site in your phone’s settings, or use a photo or the number below.' : 'No camera is available here. Use a photo or the number below.');
  }
}
async function fromPhoto(file) {
  try {
    const b = await createImageBitmap(file); let c = null;
    for (const max of [1280, 2000, 800]) {
      const k = Math.min(1, max / Math.max(b.width, b.height)), cv = document.createElement('canvas'); cv.width = Math.round(b.width * k); cv.height = Math.round(b.height * k);
      const cx = cv.getContext('2d'); cx.drawImage(b, 0, 0, cv.width, cv.height); c = decode(cx.getImageData(0, 0, cv.width, cv.height)); if (c) break;
    }
    c ? found(c) : X.toast('No barcode found in that photo. Get closer and keep it straight.');
  } catch { X.toast('That photo could not be read'); }
}
async function found(code) {
  stopCam();
  const same = c => c && c.replace(/^0+/, '') === code.replace(/^0+/, '');
  const f = store.foods, own = f.mine.find(x => same(x.code)) || f.recent.find(x => same(x.code));
  if (own) return openFood(own);
  X.openSheet(`<h2>Looking it up</h2><p class="note num">Barcode ${h(code)}</p>`);
  try {
    const x = await lookup(code); if (!document.querySelector('.sheet')) return;
    if (x && (x.per.kcal || !x.incomplete)) return openFood(x);
    X.openSheet(`<h2>Not found</h2><p class="note">${x ? `${h(x.name)} is listed, but without nutrition information.` : `No product is listed for ${h(code)}.`} Add it from the label once, and it will scan next time.</p><div class="stack gap"><button type="button" class="btn primary" data-act="fd-new" data-code="${h(code)}">Add from the label</button><button type="button" class="btn" data-act="fd-scan">Scan again</button></div>`);
  } catch (e) {
    if (document.querySelector('.sheet')) X.openSheet(`<h2>Couldn’t look it up</h2><p class="note">${h(e.message)}</p><div class="stack gap"><button type="button" class="btn primary" data-act="fd-new" data-code="${h(code)}">Add from the label</button><button type="button" class="btn" data-act="fd-scan">Scan again</button></div>`);
  }
}

// ---------- Actions. Each returns true when it handled the event. ----------
export function foodClick(a, el) {
  const d = day(), list = store.diary[d] || [];
  switch (a) {
    case 'nu-setup': openSetup(); break;
    case 'nu-set': ui.form[el.dataset.k] = el.dataset.v; setupSheet(); break;
    case 'nu-next': { const r = readProfile(); if (typeof r === 'string') { X.toast(r); break; } ui.form.pr = r; ui.step = 2; setupSheet(); document.querySelector('.sheet').scrollTop = 0; break; }
    case 'nu-back': ui.step = 1; setupSheet(); break;
    case 'nu-save': savePlan(); break;
    case 'nu-review': reviewSheet(); break;
    case 'nu-accept': { const p = store.nutrition, r = { ...p.reviews[0], ask: false, applied: true }; store.nutrition = { ...apply(p, r.next, today(), r.stats?.avgKg), reviews: [r, ...p.reviews.slice(1)] }; X.closeSheet(); X.toast('Targets updated'); X.redraw(); break; }
    case 'nu-decline': { const p = store.nutrition; store.nutrition = { ...p, reviews: [{ ...p.reviews[0], title: 'Targets kept', lines: ['You chose to keep your earlier targets.'], ask: false, next: null }, ...p.reviews.slice(1)] }; X.closeSheet(); X.redraw(); break; }
    case 'nu-undo': { const p = store.nutrition; store.nutrition = { ...p, ...p.undo, undo: null, reviews: [{ ...p.reviews[0], title: 'Targets kept', lines: ['You chose to keep your earlier targets.'], next: null }, ...p.reviews.slice(1)] }; X.closeSheet(); X.toast('Back to your earlier targets'); X.redraw(); break; }
    case 'nu-macros': ui.mac = { p: store.nutrition.targets.p, c: store.nutrition.targets.c, f: store.nutrition.targets.f }; macroSheet(); break;
    case 'nu-style': { const p = store.nutrition; store.nutrition = { ...p, style: el.dataset.v, custom: null, targets: N.split(p.targets.kcal, p.profile, el.dataset.v) }; const t = store.nutrition.targets; ui.mac = { p: t.p, c: t.c, f: t.f }; macroSheet(); X.redraw(); break; }
    case 'nu-macsave': {
      const m = ui.mac, k = N.kcalOf(m), p = store.nutrition; if (k < N.floorFor(p.profile)) { X.toast('That is lower than this app will save'); break; }
      if (k > 8000) { X.toast('Check those numbers. That is over 8,000 kcal.'); break; }
      store.nutrition = { ...p, custom: { p: m.p, share: (m.f * 9) / k }, targets: { ...m, kcal: k }, changedOn: Math.abs(k - p.targets.kcal) >= 40 ? today() : p.changedOn, undo: null };
      X.closeSheet(); X.toast('Macros saved'); X.redraw(); break;
    }
    case 'fd-day': { const n = N.addDays(d, Number(el.dataset.d)); ui.date = n >= today() ? null : n; X.redraw(); break; }
    case 'fd-add': addSheet(el.dataset.meal); break;
    case 'fd-pick': openFood(ui.list[Number(el.dataset.i)], el.getBoundingClientRect()); break;
    case 'fd-online': goOnline(el); break;
    case 'fd-meal': ui.meal = el.dataset.v; el.parentElement.querySelectorAll('.chip').forEach(c => { c.classList.toggle('on', c === el); c.setAttribute('aria-pressed', c === el); }); break;
    case 'fd-kind': { const i = unitsOf(ui.food).findIndex(o => o.k === el.dataset.v); if (i >= 0 && i !== ui.unit) pickUnit(i); break; }
    case 'fd-portion': pickUnit(Number(el.dataset.i)); break;
    case 'fd-nfu': ui.nfU = el.dataset.v; el.parentElement.querySelectorAll('.chip').forEach(c => { c.classList.toggle('on', c === el); c.setAttribute('aria-pressed', c === el); }); break;
    case 'fd-log': logFood(); break;
    case 'fd-fav': { const x = ui.food, f = store.foods.favs, on = f.some(y => y.key === x.key); store.patchFoods({ favs: on ? f.filter(y => y.key !== x.key) : [x, ...f] }); foodSheet(); break; }
    case 'fd-fix': newFood(ui.food.code, ui.food); break;
    case 'fd-delmine': { const k = ui.food.key, f = store.foods; store.patchFoods({ mine: f.mine.filter(x => x.key !== k), recent: f.recent.filter(x => x.key !== k), favs: f.favs.filter(x => x.key !== k) }); X.toast('Food deleted'); addSheet(); break; }
    case 'fd-edit': editSheet(el.dataset.id); break;
    case 'fd-esave': if (!$('fd-eq') && $('fd-qty')) {
      const e = ui.edit, a = amountOf(), u = unitsOf(ui.food)[ui.unit]; if (!(a.g > 0)) { X.toast(needs()); break; }
      const same = u.label === e.unit && Number(ui.qty) === e.q && Math.abs(a.g - e.g) < 0.1;
      const n = same ? { ...e, meal: ui.meal } : { ...e, meal: ui.meal, unit: u.label, q: Number(ui.qty), g: Math.round(a.g * 10) / 10, ...Object.fromEntries(KEYS.map(k => [k, Math.round(a[k] * 10) / 10])) };
      if (saveDay(d, list.map(x => (x.id === n.id ? n : x)))) { X.closeSheet(); X.redraw(); } break;
    } else { const q = $('fd-eq') ? val($('fd-eq').value) : 0; if ($('fd-eq') && !(q > 0)) { X.toast('Enter an amount'); break; } const n = { ...scaled(q), meal: ui.meal }; saveDay(d, list.map(x => (x.id === n.id ? n : x))); X.closeSheet(); X.redraw(); break; }
    case 'fd-del': saveDay(d, list.filter(x => x.id !== ui.edit.id)); X.closeSheet(); X.toast('Deleted'); X.redraw(); break;
    case 'fd-new': newFood(el.dataset.code || ''); break;
    case 'fd-savenew': saveNew(); break;
    case 'fd-quick': quickSheet(); break;
    case 'fd-quicksave': {
      const m = Object.fromEntries(['p', 'c', 'f'].map(k => [k, val($('qa-' + k).value) || 0])), k = val($('qa-kcal').value) || N.kcalOf(m); if (!(k > 0)) { X.toast('Enter the calories'); break; }
      if (saveDay(d, [...list, { id: uid(), meal: ui.meal, name: $('qa-name').value.trim() || 'Quick add', unit: '', q: 0, g: 0, kcal: k, ...m, fb: 0, su: 0, sf: 0, na: 0 }])) { X.closeSheet(); X.toast(`Added, ${rd(k)} kcal`); X.redraw(); } break;
    }
    case 'fd-copy': { const y = (store.diary[N.addDays(d, -1)] || []).filter(x => x.meal === el.dataset.meal).map(x => ({ ...x, id: uid() })); saveDay(d, [...list, ...y]); X.toast('Copied from the day before'); X.redraw(); break; }
    case 'fd-savemeal': ui.meal = el.dataset.meal; X.openSheet(`<h2>Save as a meal</h2><p class="note">Add all ${list.filter(x => x.meal === ui.meal).length} foods again with one tap.</p><div class="stack gap">${field('Meal name', '<input class="input" id="sm-name" autocomplete="off" maxlength="60" placeholder="Usual breakfast">')}<button type="button" class="btn primary" data-act="fd-mealsave">Save meal</button></div>`); break;
    case 'fd-mealsave': { const n = $('sm-name').value.trim(); if (!n) { X.toast('Give the meal a name'); break; } store.patchFoods({ meals: [{ id: uid(), name: n, items: list.filter(x => x.meal === ui.meal) }, ...store.foods.meals] }); X.closeSheet(); X.toast('Meal saved'); break; }
    case 'fd-usemeal': { const m = store.foods.meals.find(x => x.id === el.dataset.id); if (!m) break; ui.sm = m; X.openSheet(`<h2 class="fname">${h(m.name)}</h2><p class="note num">${rd(sum(m.items).kcal)} kcal</p><table class="simple gap">${m.items.map(x => `<tr><td>${h(x.name)}</td><td>${rd(x.kcal)}</td></tr>`).join('')}</table><div class="stack gap"><button type="button" class="btn primary" data-act="fd-mealadd">Add to ${MEALS.find(k => k[0] === ui.meal)[1].toLowerCase()}</button><button type="button" class="btn danger" data-act="fd-mealdel" data-hold="Keep holding to delete this meal">Hold to delete meal</button></div>`); break; }
    case 'fd-mealadd': if (saveDay(d, [...list, ...ui.sm.items.map(x => ({ ...x, id: uid(), meal: ui.meal }))])) { X.closeSheet(); X.toast('Meal added'); X.redraw(); } break;
    case 'fd-mealdel': store.patchFoods({ meals: store.foods.meals.filter(x => x.id !== ui.sm.id) }); X.toast('Meal deleted'); addSheet(); break;
    case 'fd-weigh': { const v = val($('fd-bw')?.value); if (!v || toKg(v) < 30 || toKg(v) > 350) { X.toast('Enter your bodyweight'); break; } store.setCheckin(d, { bw: v }); X.toast('Weight saved'); X.redraw(); break; }
    case 'fd-scan': if (el.dataset.meal) ui.meal = el.dataset.meal; scanSheet(); break;
    case 'fd-code': { const c = $('sc-code').value.replace(/\D/g, ''); if (!checksumOk(c)) { X.toast('Check the number. It should be the 8, 12 or 13 digits under the bars.'); break; } found(c); break; }
    default: return false;
  }
  return true;
}
let typing;
export function foodInput(el) {
  if (el.id === 'fd-q') { ui.q = el.value; clearTimeout(typing); typing = setTimeout(() => runSearch(el.value), 60); }
  else if (el.dataset.nu && el.type !== 'checkbox') { ui.form[el.dataset.nu] = el.value; if (['perWeek', 'weight'].includes(el.dataset.nu)) movePace(); }
  else if (el.dataset.mac) {
    ui.mac[el.dataset.mac] = Math.max(0, Math.round(val(el.value) || 0));
    const k = N.kcalOf(ui.mac), fl = N.floorFor(store.nutrition.profile), min = { ...N.minimums(store.nutrition.profile), f: N.fatMin(store.nutrition.profile, k, store.nutrition.style) };
    $('mac-total').firstChild.textContent = `${rd(k)} kcal`;
    $('mac-warn').innerHTML = `${ui.mac.f < min.f ? `<p class="note">Fat under ${min.f} g a day for long can affect hormones and health.</p>` : ''}${ui.mac.c < min.c ? `<p class="note">Carbs under ${min.c} g can make training feel harder.</p>` : ''}${k < fl ? `<p class="say stop">The lowest this app will save for you is ${rd(fl)} kcal. For anything lower, work with a dietitian or doctor.</p>` : ''}`;
  } else if (el.id === 'fd-qty') { ui.qty = val(el.value) || 0; $('fd-facts').innerHTML = facts(amountOf()); }
  else if (el.id === 'fd-pkg') { ui.food = { ...ui.food, pkg: val(el.value) || 0 }; $('fd-facts').innerHTML = facts(amountOf()); }
  else if (el.id === 'fd-eq') $('fd-facts').innerHTML = facts(scaled(val(el.value) || 0));
  else return false;
  return true;
}
export function foodChange(el) {
  if (el.dataset.nu && el.type === 'checkbox') { ui.form[el.dataset.nu] = el.checked; setupSheet(); }
  else if (el.id === 'sc-photo') { if (el.files?.[0]) fromPhoto(el.files[0]); }
  else return false;
  return true;
}
/** The weight goal and pace, for the Progress tab. */
export function foodGoal() {
  const p = store.nutrition; if (!p) return null;
  const r = (p.reviews || [])[0];
  return { start: fromKg(p.startKg), goal: p.profile.goalKg ? fromKg(p.profile.goalKg) : null, note: r ? `${r.title}. ${r.lines[0] || ''}` : 'Your first food review comes with your next weekly check-in.' };
}
export const resetFood = () => { ui.date = null; };
