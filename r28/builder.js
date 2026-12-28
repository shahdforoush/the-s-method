// The workout builder: clients make their own programs, in the same format the coach's site writes.
// Everything is saved on this phone as they type. app.js draws the page and passes its helpers in.
import { store, validateProgram, weekInfo, rpeFor, resolveDay, formatLabel, techLabel, today, blockLetter as L } from './store.js';
import { warmText } from './warmups.js';
import { programXlsx, programPdf } from './files.js';

let C = {}; // h, toast, openSheet, closeSheet, ICON, redraw, library, shareFile, effort, use, uid
export function initBuilder(ctx) { C = ctx; }
const h = s => C.h(s);
const $ = id => document.getElementById(id);
const clone = o => JSON.parse(JSON.stringify(o));
const uid = () => C.uid();
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const secs = s => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}s`);

const B = { p: null, tab: 'days', day: 0, item: null, group: null, week: 0, pick: null, open: new Set(), fresh: null };
export const building = () => !!B.p;
export const ownPrograms = () => Object.values(store.myPrograms).filter(p => p.own).sort((a, b) => (Number(b.updated) || 0) - (Number(a.updated) || 0));

// ---------- the program ----------
const WEEK = [['half', '6.5–7', '7–7.5'], ['base', '7.5–8', '8.5–9'], ['base', '8–8.5', '9–9.5'], ['plus', '8.5–9', '9.5–10']];
const makeWeek = (i, only) => {
  const [sets, main, acc] = WEEK[only ? 1 : i % 4];
  return { week: i + 1, block: `Block ${Math.floor(i / 4) + 1}`, sets, rpeCompound: main, rpeIsolation: acc, note: '', ...(sets === 'half' ? { deload: true } : {}) };
};
// Workout ids are unique across programs, so a finished workout never counts toward another program.
const newDay = n => ({ id: 'd' + uid(), name: `Day ${n}`, focus: '', warmup: [], blocks: [] });
const arr = v => (Array.isArray(v) ? v : []);
function normal(p) {
  p.schema = 2; p.own = true;
  for (const k of ['rehab', 'warmup', 'stretching', 'guide', 'cautions', 'painKeys']) p[k] = arr(p[k]);
  p.maxes = p.maxes || {}; p.goals = p.goals || {};
  p.rehab.forEach(r => { r.phases = arr(r.phases); });
  p.guide.forEach(g => { g.items = arr(g.items); });
  p.weeks.forEach((w, i) => { w.week = i + 1; });
  p.days.forEach(d => {
    d.warmup = arr(d.warmup);
    d.blocks = arr(d.blocks).filter(b => b && typeof b === 'object');
    d.blocks.forEach(b => { b.items = arr(b.items).filter(it => it?.rehab || it?.name); b.format = b.format || 'straight'; });
    d.blocks = d.blocks.filter(b => b.items.length);
  });
  return p;
}
function save() {
  const p = B.p; if (!p) return;
  p.updated = Date.now();
  p.rehab.forEach(r => r.phases.forEach(f => { f.dose = `${f.sets || 3} × ${f.reps || 'as needed'}`; }));
  try {
    store.saveMyProgram(p);
    if (store.program?.id === p.id) { store.program = p; if (store.state.week > p.weeks.length) store.patchState({ week: p.weeks.length }); }
  } catch { C.toast('This phone is out of space, so the last change was not saved.'); }
}
const lifts = p => p.days.reduce((a, d) => a + d.blocks.reduce((x, b) => x + b.items.length, 0), 0);

const getP = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
function setP(o, path, v) {
  const ks = path.split('.'), last = ks.pop();
  let at = o; for (const k of ks) { if (at[k] == null || typeof at[k] !== 'object') { if (v === '') return; at[k] = {}; } at = at[k]; }
  if (v === '' && !Array.isArray(at)) delete at[last]; else at[last] = v;
}
const parseWarm = s => String(s || '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean).map(x => {
  const m = x.match(/(\d+(?:\.\d+)?)\s*%?\s*[x×*]\s*(\d+)/i) || x.match(/(\d+(?:\.\d+)?)/);
  return m ? { pct: Math.min(100, Number(m[1])), reps: m[2] ? Number(m[2]) : 5 } : null;
}).filter(Boolean);
const fmtWarm = a => arr(a).map(w => `${w.pct}%×${w.reps}`).join(', ');

const day = () => B.p.days[Math.min(B.day, B.p.days.length - 1)];
const at = () => { const [bi, ii] = B.item, b = day().blocks[bi]; return { bi, ii, b, it: b?.items[ii], path: `days.${B.p.days.indexOf(day())}.blocks.${bi}.items.${ii}` }; };
const baseId = id => String(id || '').replace(/--\d+$/, '');
const exOf = id => C.library()?.byId[id] || C.library()?.byId[baseId(id)];
/** The log is kept per exercise, so the same lift twice in a workout needs two names in the data. */
function freeId(id, skip) {
  const used = new Set(day().blocks.flatMap(b => b.items).filter(x => x !== skip).map(x => x.id));
  let out = baseId(id); for (let n = 2; used.has(out); n++) out = `${baseId(id)}--${n}`;
  return out;
}
function itemFrom(ex) {
  const t = ex.type || [], it = { id: freeId(ex.id), name: ex.name, sets: 3, reps: '8–12', kind: ex.kind || 'compound', track: ex.track || 'load' };
  if (it.kind === 'isolation') it.reps = '10–15';
  if (t.includes('power')) { it.reps = '3–5'; it.kind = 'other'; }
  if (it.track === 'time' || t.includes('stretch')) { it.track = 'time'; it.reps = '30–45 s'; }
  return it;
}

// Rough session length: warm-up, about 40 seconds a set, rests and changeovers. Same sums as the coach's site.
function estMinutes(p, d) {
  const wk = p.weeks.find(w => !w.deload && w.sets === 'base') || p.weeks[0];
  const warm = d.warmup.length ? d.warmup : p.warmup;
  let sec = warm.length ? Math.min(600, Math.max(300, warm.length * 75)) : 0;
  for (const b of resolveDay(p, d, wk, { rehabPhase: {}, swaps: {} })) {
    const its = b.items, n = it => Number(it.sets) || 3;
    sec += 60 + its.reduce((a, it) => a + (it.technique ? (it.technique.drops || 2) * 30 : 0) + arr(it.warmup).length * 60, 0);
    if (b.format !== 'straight' && its.length > 1) { const r = Math.max(...its.map(n)); sec += r * (its.length * 45 + 15) + (r - 1) * (b.rest || 90); }
    else for (const it of its) sec += n(it) * 40 + (n(it) - 1) * (it.rest || b.rest || (it.kind === 'compound' ? 150 : it.kind === 'isolation' ? 75 : 60));
  }
  return Math.round(sec / 60);
}

// ---------- controls ----------
const inp = (label, path, val, { t = 's', ph = '', num = false } = {}) => `<label class="field"><span>${label}</span><input class="input ${num ? 'num' : ''}" data-bd="${h(path)}" data-t="${t}" ${t === 'n' ? 'type="number" inputmode="decimal" min="0"' : 'autocomplete="off"'} value="${h(val ?? '')}" placeholder="${h(ph)}"></label>`;
const area = (label, path, val, ph = '', t = 's') => `<label class="field"><span>${label}</span><textarea class="input" data-bd="${h(path)}" data-t="${t}" placeholder="${h(ph)}">${h(val ?? '')}</textarea></label>`;
const seg = (label, path, val, opts, t = 's') => `<div class="field"><span>${label}</span><div class="seg" role="group" aria-label="${label}">${opts.map(([v, l]) => `<button type="button" class="chip ${String(val ?? '') === String(v) ? 'on' : ''}" aria-pressed="${String(val ?? '') === String(v)}" data-act="bd-set" data-k="${h(path)}" data-t="${t}" data-v="${h(v)}">${l}</button>`).join('')}</div></div>`;
const sw = (label, path, on, list = '') => `<label class="toggle-row"><span>${h(label)}</span><input type="checkbox" class="sw" data-bd="${h(path)}" data-t="${list ? 'in' : 'b'}" data-v="${h(list)}" data-k="${h(path + list)}" ${on ? 'checked' : ''}></label>`;
const fold = (key, title, sub, body) => `<details class="fold" data-bfold="${key}" ${B.open.has(key) ? 'open' : ''}><summary><span>${title}${sub ? `<small>${sub}</small>` : ''}</span></summary><div class="fold-body stack">${body}</div></details>`;
const x = (act, attrs, label) => `<button type="button" class="icon-btn" data-act="${act}" ${attrs} aria-label="${label}">${C.ICON.close}</button>`;
/** A list of small records (drills, stretches): the first field on its own line, the others under it. */
function rows(path, list, cols, addLabel) {
  return `${list.map((r, i) => `<div class="bd-row"><div class="bd-top">${inp(cols[0][1], `${path}.${i}.${cols[0][0]}`, r[cols[0][0]], { ph: cols[0][2], t: cols[0][3] })}${x('bd-row-del', `data-p="${path}" data-i="${i}"`, 'Remove')}</div>
    ${cols.length > 1 ? `<div class="two">${cols.slice(1).map(c => inp(c[1], `${path}.${i}.${c[0]}`, r[c[0]], { ph: c[2], t: c[3] })).join('')}</div>` : ''}</div>`).join('')}
    <button type="button" class="btn small" data-act="bd-row-add" data-p="${path}">${addLabel}</button>`;
}
const DRILL = [['drill', 'Drill', 'Bike, band pull-aparts…'], ['phase', 'Part', 'Raise, stretch, activate'], ['dose', 'How much', '3 min']];
const STRETCH = [['drill', 'Stretch', 'Couch stretch'], ['area', 'Area', 'Hip flexors'], ['dose', 'How long', '2 × 30 s']];
const PHASE = [['exercise', 'Drill', 'Wrist extensor hold'], ['name', 'Phase name', 'Settle'], ['weeks', 'Weeks', '1–2'], ['sets', 'Sets', '3', 'n'], ['reps', 'Reps or time', '30 s'], ['notes', 'Note', '']];

// ---------- page ----------
export function builderView() {
  const p = B.p, active = store.program?.id === p.id;
  const tabs = [['days', 'Workouts'], ['weeks', 'Weeks'], ['more', 'Details']];
  return `<div class="topbar"><button type="button" class="link" data-act="bd-done">Done</button><span class="note bd-saved">Saved on this phone</span><button type="button" class="link" data-act="bd-share">Share</button><div class="bar"></div></div>
    <h1 class="big bd-title">${h(p.title)}</h1>
    <p class="lede">${plural(p.weeks.length, 'week')}, ${plural(p.days.length, 'workout')} a week</p>
    <div class="seg gap" role="group" aria-label="Part of the program">${tabs.map(([k, l]) => `<button type="button" class="chip ${B.tab === k ? 'on' : ''}" aria-pressed="${B.tab === k}" data-act="bd-tab" data-v="${k}">${l}</button>`).join('')}</div>
    ${{ days: daysTab, weeks: weeksTab, more: moreTab }[B.tab]()}
    <div class="stack bd-end">${active ? '<p class="note">This is your active program, so changes show up in Today straight away.</p>' : '<button type="button" class="btn primary" data-act="bd-use">Use this program</button>'}</div>`;
}

function badges(it) {
  const n = arr(it.warmup).length;
  return [it.rpe && `RPE ${it.rpe}`, it.pct && `${it.pct}% of 1RM`, it.rest && `rest ${secs(it.rest)}`, it.tempo && `tempo ${it.tempo}`, n ? `${n} warm-up` : it.noWarm && 'no warm-up sets', it.technique && techLabel(it.technique), it.priority && 'priority', it.byWeek && 'week changes', it.notes && 'note'].filter(Boolean).join(', ');
}
const rehabName = it => B.p.rehab.find(r => r.id === it.rehab)?.title || 'Rehab drill';
function daysTab() {
  const p = B.p, d = day(), di = p.days.indexOf(d), mins = estMinutes(p, d), n = d.blocks.flatMap(b => b.items).length;
  return `<div class="days bd-days">${p.days.map((q, i) => `<button type="button" class="day ${i === di ? 'on' : ''}" ${i === di ? 'aria-current="true"' : ''} data-act="bd-day" data-i="${i}"><b>${h(q.name || `Day ${i + 1}`)}</b><small>${plural(q.blocks.flatMap(b => b.items).length, 'lift')}</small></button>`).join('')}</div>
    <div class="bd-links"><button type="button" class="link" data-act="bd-day-add">Add workout</button><button type="button" class="link" data-act="bd-day-sheet">Edit ${h(d.name || 'workout')}</button></div>
    <div class="folds">${fold('warm', 'Warm-up', d.warmup.length ? plural(d.warmup.length, 'drill') : p.warmup.length ? 'Uses the general warm-up from Details' : 'None yet', rows(`days.${di}.warmup`, d.warmup, DRILL, 'Add drill'))}</div>
    ${n ? `<div class="bcards bd-lifts">${d.blocks.map((b, bi) => {
      const fl = formatLabel(b.format, b.items.length), many = b.items.length > 1;
      return `<section class="box blk" aria-label="Block ${L(bi)}"><span class="tile" aria-hidden="true">${L(bi)}</span><div>${b.items.map((it, ii) => `<button type="button" class="bd-lift" data-act="bd-item" data-b="${bi}" data-i="${ii}"><span class="lx"><span>${h(it.rehab ? rehabName(it) : it.name)}</span><span class="num">${it.rehab ? 'By phase' : `${h(it.sets ?? 3)} × ${h(it.reps || '–')}`}</span></span>${badges(it) ? `<span class="lx-d">${h(badges(it))}</span>` : ''}</button>`).join('')}
        ${many ? `<div class="row bd-join"><span class="note">${fl || 'One after the other'}${b.rest ? `, rest ${secs(b.rest)}${fl ? ' after each round' : ''}` : ''}</span><button type="button" class="link" data-act="bd-group" data-b="${bi}">Edit group</button></div>` : ''}</div></section>`;
    }).join('')}</div>
    <div class="row"><p class="note num">About ${mins} min with ${d.warmup.length || p.warmup.length ? 'warm-up and ' : ''}rests</p>${n > 1 ? '<button type="button" class="link" data-act="bd-order">Reorder</button>' : ''}</div>
    ${mins > 60 ? '<p class="note bd-hint">Your coach aims for 45 to 60 minutes. Fewer sets, or a superset, will shorten this.</p>' : ''}`
    : '<section class="box"><p class="empty">No exercises yet. Pick some from the library to start this workout.</p></section>'}
    <button type="button" class="btn ${n ? '' : 'primary'} gap" data-act="bd-add">Add exercises</button>
    ${p.rehab.some(r => r.phases.length) ? '<button type="button" class="btn gap" data-act="bd-rehab-add">Add rehab drill</button>' : ''}`;
}

const SETS = [['base', 'Usual'], ['two', 'Max 2'], ['half', 'Half'], ['plus', '+1']];
const setsText = { base: 'usual sets', two: '2 sets at most', half: 'half the sets', plus: 'one extra set on priority lifts' };
function weeksTab() {
  const p = B.p;
  return `<section class="box gap wkbox"><div class="weeks" aria-hidden="true">${p.weeks.map((w, i) => `<span class="chip"><i class="${w.deload || w.sets === 'half' ? 'easy' : ''}" style="height:${Math.round(C.effort(w) * 72)}px"></i><span>${i + 1}</span></span>`).join('')}</div>
    <p class="note key">Taller bars are harder weeks. Striped bars are deloads.</p>
    ${p.weeks.map((w, i) => `<button type="button" class="item" data-act="bd-week" data-i="${i}"><span>Week ${i + 1}${w.block ? `, ${h(w.block)}` : ''}<br><span class="note">${[w.deload && 'deload', setsText[w.sets || 'base']].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase())}</span></span><span class="end">RPE ${h(w.rpeCompound || '–')}<br>${h(w.rpeIsolation || '–')}</span></button>`).join('')}
    <p class="note gap">RPE is how hard a set feels, out of 10. The top number is for main lifts, the one under it for accessories.</p></section>
    <button type="button" class="btn gap" data-act="bd-week-add">Add week</button>`;
}

function moreTab() {
  const p = B.p, lib = C.library(), seen = new Map();
  p.days.forEach(d => d.blocks.forEach(b => b.items.forEach(it => { if (!it.rehab && it.track === 'load') seen.set(it.id, it.name); })));
  return `<section class="box gap stack">${inp('Program name', 'title', p.title, { ph: 'My program' })}${inp('Short description', 'subtitle', p.subtitle, { ph: 'Upper and lower, 8 weeks' })}${seg('Weights in', 'units', p.units, [['lb', 'lb'], ['kg', 'kg']])}</section>
    <div class="folds">
    ${fold('gwarm', 'General warm-up', p.warmup.length ? plural(p.warmup.length, 'drill') : 'For workouts without their own', rows('warmup', p.warmup, DRILL, 'Add drill'))}
    ${fold('cool', 'Cool-down stretches', p.stretching.length ? plural(p.stretching.length, 'stretch').replace('stretchs', 'stretches') : 'Shown at the end of every workout', rows('stretching', p.stretching, STRETCH, 'Add stretch'))}
    ${fold('max', 'One-rep maxes', 'Turns % of 1RM into a weight', seen.size ? `<p class="note">Leave blank and the app estimates from your logged sets.</p>${[...seen].map(([id, name]) => inp(h(name), `maxes.${id}`, p.maxes[id], { t: 'n', ph: p.units, num: true })).join('')}` : '<p class="note">Add exercises first.</p>')}
    ${fold('protect', 'Areas to protect', p.cautions.length ? `${p.cautions.length} chosen` : 'Exercises that load them are listed last', lib ? Object.entries(lib.flags).map(([k, v]) => sw(v, 'cautions', p.cautions.includes(k), k)).join('') : '')}
    ${fold('pain', 'Pain check', p.painKeys.length ? p.painKeys.map(k => h(k.label)).join(', ') : 'Rate pain 0 to 10 on chosen lifts', `<p class="note">Name an area here, then turn it on for the exercises that load it.</p>${rows('painKeys', p.painKeys, [['label', 'Area', 'Left shoulder']], 'Add area')}`)}
    ${fold('rehab', 'Rehab drills', p.rehab.length ? plural(p.rehab.length, 'plan') : 'Drills that progress in phases', `<p class="note">Use this for a plan a physio or your coach has given you. Add it to a workout under Workouts.</p>${p.rehab.map((r, ri) => `<div class="bd-sub stack"><div class="bd-top">${inp('Name', `rehab.${ri}.title`, r.title, { ph: 'Left elbow' })}${x('bd-row-del', `data-p="rehab" data-i="${ri}"`, 'Remove plan')}</div>${inp('When to move up a phase', `rehab.${ri}.gate`, r.gate, { ph: 'Pain under 3 for a week' })}${rows(`rehab.${ri}.phases`, r.phases, PHASE, 'Add phase')}</div>`).join('')}<button type="button" class="btn small" data-act="bd-row-add" data-p="rehab">Add plan</button>`)}
    ${fold('guide', 'Guidelines', p.guide.length ? plural(p.guide.length, 'section') : 'Notes shown in Plan', `${p.guide.map((g, i) => `<div class="bd-sub stack"><div class="bd-top">${inp('Heading', `guide.${i}.title`, g.title, { ph: 'Progression' })}${x('bd-row-del', `data-p="guide" data-i="${i}"`, 'Remove section')}</div>${area('One point per line', `guide.${i}.items`, g.items.join('\n'), '', 'lines')}</div>`).join('')}<button type="button" class="btn small" data-act="bd-row-add" data-p="guide">Add section</button>`)}
    </div>
    <div class="stack gap"><button type="button" class="btn" data-act="bd-copy">Duplicate program</button>
    <button type="button" class="btn danger" data-act="bd-delete" data-hold="Keep holding to delete this program from your phone">Hold to delete program</button></div>`;
}
const NEWROW = {
  warmup: { drill: '', phase: '', dose: '' }, stretching: { drill: '', area: '', dose: '' }, painKeys: { key: '', label: '' },
  rehab: { id: '', title: '', gate: '', painKey: '', phases: [] }, guide: { title: '', items: [] }, phases: { phase: 1, name: 'Start', weeks: '', exercise: '', sets: 3, reps: '', track: 'reps', notes: '' },
};

// ---------- sheets ----------
function sheet(html, from) {
  const was = document.querySelector('.sheet')?.scrollTop || 0, title = document.querySelector('.sheet h2')?.textContent;
  C.openSheet(html, from);
  if (title && title === document.querySelector('.sheet h2')?.textContent) document.querySelector('.sheet').scrollTop = was;
}
let redrawSheet = null; // what to draw again after a choice inside a sheet
const show = (fn, from) => { redrawSheet = fn; fn(from); };

function newSheet() {
  const f = B.fresh;
  sheet(`<h2>New program</h2><p class="note">Pick a shape to start. You can change all of it later.</p><div class="stack gap">
    <label class="field"><span>Name</span><input class="input" id="bd-new-name" autocomplete="off" placeholder="My program" value="${h(f.name)}"></label>
    <div class="field"><span>Workouts a week</span><div class="seg" role="group" aria-label="Workouts a week">${[1, 2, 3, 4, 5, 6].map(n => `<button type="button" class="chip ${f.days === n ? 'on' : ''}" aria-pressed="${f.days === n}" data-act="bd-new-days" data-v="${n}">${n}</button>`).join('')}</div></div>
    <div class="field"><span>Weeks</span><div class="seg" role="group" aria-label="Weeks">${[1, 4, 8, 12].map(n => `<button type="button" class="chip ${f.weeks === n ? 'on' : ''}" aria-pressed="${f.weeks === n}" data-act="bd-new-weeks" data-v="${n}">${n}</button>`).join('')}</div></div>
    <p class="note">${f.weeks > 1 ? 'The first week of every four is an easy one, then effort builds. Change it under Weeks.' : 'One week you can repeat as often as you like.'}</p>
    <button type="button" class="btn primary" data-act="bd-create">Start building</button></div>`);
}

function itemSheet(from) {
  const { bi, ii, b, it, path } = at(), p = B.p; if (!it) return C.closeSheet();
  const joined = b.items.length > 1, fl = formatLabel(b.format, b.items.length), next = day().blocks[bi + 1];
  const place = `<div class="stack gap">
      ${!joined && next ? `<button type="button" class="btn" data-act="bd-join">Superset with ${h(next.items.length > 1 ? 'the next group' : next.items[0].rehab ? rehabName(next.items[0]) : next.items[0].name)}</button>` : ''}
      ${joined ? '<button type="button" class="btn" data-act="bd-split">Take out of this group</button>' : ''}
      ${it.rehab ? '' : '<button type="button" class="btn" data-act="bd-item-copy">Duplicate</button>'}
      <button type="button" class="btn danger" data-act="bd-item-del">Remove from workout</button></div>`;
  if (it.rehab) return sheet(`<h2>${h(rehabName(it))}</h2><p class="note">Sets and reps come from the phase you are on. Edit the phases under Details, Rehab drills.</p>${place}`, from);
  const ex = exOf(it.id), t = it.technique, w1 = weekInfo(p, 1);
  sheet(`<h2>${h(it.name)}</h2><p class="note">${h([ex?.muscle, ex?.equip].filter(Boolean).join(', ') || 'Your own exercise')}</p>
    <button type="button" class="link" data-act="bd-change">Change exercise</button>
    <div class="stack">
    <div class="three">${inp('Sets', path + '.sets', it.sets, { t: 'n', ph: '3', num: true })}${inp('Reps', path + '.reps', it.reps, { ph: '8–12' })}${inp('RPE', path + '.rpe', it.rpe, { ph: rpeFor({ kind: it.kind }, w1) || '–' })}</div>
    <div class="three">${inp('Rest, sec', path + '.rest', it.rest, { t: 'n', ph: fl ? 'group' : 'auto', num: true })}${inp('% of 1RM', path + '.pct', it.pct, { ph: '–' })}${inp('Tempo', path + '.tempo', it.tempo, { ph: '3-1-1-0' })}</div>
    <p class="note">Leave RPE blank to follow each week's target.${fl ? ' Rest comes after the whole round, so set it for the group.' : ''}</p>
    ${area('Note to yourself', path + '.notes', it.notes, 'Setup, cues, what to feel')}</div>
    ${fold('i-warm', 'Warm-up sets', fmtWarm(it.warmup) || (it.noWarm ? 'None' : 'Automatic'), `<p class="note">Leave this blank and the app adds warm-up sets to the first lift for each body area.</p>${inp('Percent of your working weight × reps', path + '.warmup', fmtWarm(it.warmup), { t: 'warm', ph: '50%×8, 70%×5, 85%×2' })}${arr(it.warmup).length ? '' : '<button type="button" class="btn small" data-act="bd-warm">Use 50%×8, 70%×5, 85%×2</button>'}${arr(it.warmup).length ? '' : sw('No warm-up sets', path + '.noWarm', it.noWarm)}`)}
    ${fold('i-tech', 'Drop sets and myo-reps', t ? h(techLabel(t)) : 'None', `<div class="opts" role="group" aria-label="Technique on the last set">${[['', 'None'], ['drop', 'Drop set'], ['myo', 'Myo-reps'], ['restpause', 'Rest-pause']].map(([v, l]) => `<button type="button" class="chip ${(t?.type || '') === v ? 'on' : ''}" aria-pressed="${(t?.type || '') === v}" data-act="bd-tech" data-v="${v}">${l}</button>`).join('')}</div>
      ${t ? `<div class="two">${inp(t.type === 'drop' ? 'Drops' : 'Mini-sets', path + '.technique.drops', t.drops, { t: 'n', ph: '2', num: true })}${inp('From week', path + '.technique.fromWeek', t.fromWeek, { t: 'n', ph: '1', num: true })}</div>` : ''}<p class="note">Added to the last set, and skipped in deload weeks. Best on machines, cables and small lifts.</p>`)}
    ${fold('i-week', 'Week by week', it.byWeek ? `Changed in week ${Object.keys(it.byWeek).join(', ')}` : 'Same rule every week', `<p class="note">Fill in only what changes. Blank boxes follow the exercise and the week.</p>${p.weeks.map(w => { const o = it.byWeek?.[w.week] || {}, wp = `${path}.byWeek.${w.week}`; return `<div class="bd-sub"><b>Week ${w.week}${w.deload ? ', deload' : ''}</b><div class="bd-four">${inp('Sets', wp + '.sets', o.sets, { t: 'n', num: true })}${inp('Reps', wp + '.reps', o.reps)}${inp('RPE', wp + '.rpe', o.rpe)}${inp('% 1RM', wp + '.pct', o.pct)}</div>${inp('Note', wp + '.note', o.note)}</div>`; }).join('')}`)}
    ${fold('i-kind', 'Type and swaps', { compound: 'Main lift', isolation: 'Accessory' }[it.kind] || 'Other', `${seg('Type', path + '.kind', it.kind, [['compound', 'Main lift'], ['isolation', 'Accessory'], ['other', 'Other']])}${seg('Log', path + '.track', it.track, [['load', 'Weight'], ['reps', 'Reps only'], ['time', 'Time']])}
      ${sw('Priority: one extra set in +1 weeks', path + '.priority', it.priority)}${p.painKeys.filter(k => k.label).map(k => sw(`Rate pain: ${k.label}`, path + '.pain', arr(it.pain).includes(k.key), k.key)).join('')}
      ${inp('Alternative, shown under the name', path + '.alt', it.alt, { ph: 'or dumbbell press' })}${inp('Swap to suggest', path + '.swap', it.swap, { ph: 'If this hurts, use…' })}`)}
    ${place}`, from);
}

function groupSheet(from) {
  const b = day().blocks[B.group]; if (!b) return C.closeSheet();
  const path = `days.${B.p.days.indexOf(day())}.blocks.${B.group}`;
  sheet(`<h2>Group</h2><p class="note">${b.items.map(it => h(it.rehab ? rehabName(it) : it.name)).join(', ')}</p><div class="stack gap">
    ${seg('How to do them', path + '.format', b.format, [['superset', b.items.length > 2 ? 'Triset' : 'Superset'], ['circuit', 'Circuit'], ['straight', 'One by one']])}
    ${inp(b.format === 'straight' ? 'Rest between sets, seconds' : 'Rest after each round, seconds', path + '.rest', b.rest, { t: 'n', ph: '90', num: true })}
    ${area('Note for this group', path + '.notes', b.notes)}
    <button type="button" class="btn" data-act="bd-group-add">Add exercise to this group</button>
    <button type="button" class="btn" data-act="bd-ungroup">Split into single exercises</button>
    <button type="button" class="btn danger" data-act="bd-group-del">Remove all from workout</button></div>`, from);
}

function weekSheet() {
  const p = B.p, i = B.week, w = p.weeks[i], k = `weeks.${i}`; if (!w) return C.closeSheet();
  sheet(`<h2>Week ${i + 1}</h2><div class="stack gap">
    ${inp('Phase', k + '.block', w.block, { ph: 'Block 1' })}
    ${seg('Sets', k + '.sets', w.sets || 'base', SETS)}<p class="note">${{ base: 'Every exercise keeps its own sets.', two: 'No exercise goes over 2 sets.', half: 'Sets are halved, rounded up.', plus: 'Priority exercises get one extra set.' }[w.sets || 'base']}</p>
    <div class="two">${inp('RPE, main lifts', k + '.rpeCompound', w.rpeCompound, { ph: '8' })}${inp('RPE, accessories', k + '.rpeIsolation', w.rpeIsolation, { ph: '9' })}</div>
    ${sw('Deload week', k + '.deload', w.deload)}
    ${area('Note for the week', k + '.note', w.note)}
    <button type="button" class="btn" data-act="bd-week-copy">Duplicate week</button>
    ${p.weeks.length > 1 ? '<button type="button" class="btn danger" data-act="bd-week-del">Remove week</button>' : ''}</div>`);
}

function daySheet() {
  const p = B.p, d = day(), i = p.days.indexOf(d);
  sheet(`<h2>Edit workout</h2><div class="stack gap">${inp('Name', `days.${i}.name`, d.name, { ph: `Day ${i + 1}` })}${inp('Focus', `days.${i}.focus`, d.focus, { ph: 'Upper, lower, full body…' })}
    <div class="two"><button type="button" class="btn" data-act="bd-day-mv" data-d="-1" ${i ? '' : 'disabled'}>Move earlier</button><button type="button" class="btn" data-act="bd-day-mv" data-d="1" ${i < p.days.length - 1 ? '' : 'disabled'}>Move later</button></div>
    <button type="button" class="btn" data-act="bd-day-copy">Duplicate workout</button>
    ${p.days.length > 1 ? '<button type="button" class="btn danger" data-act="bd-day-del" data-hold="Keep holding to delete this workout">Hold to delete workout</button>' : ''}</div>`);
}

function orderSheet() {
  const bs = day().blocks, nm = it => h(it.rehab ? rehabName(it) : it.name);
  const arrows = (a, i, n) => [-1, 1].map(d => `<button type="button" class="icon-btn" data-act="bd-mv" ${a} data-d="${d}" ${i + d < 0 || i + d >= n ? 'disabled' : ''} aria-label="Move ${d < 0 ? 'up' : 'down'}">${d < 0 ? C.ICON.up : C.ICON.down}</button>`).join('');
  sheet(`<h2>Reorder</h2><p class="note">Move an exercise or a whole group, or change the order inside one.</p><div class="gap">${bs.map((b, bi) => `<div class="ro-block"><div class="ro-row"><span class="ltr">${L(bi)}</span><div class="ro-t">${b.items.length > 1 ? `<span class="note">${h(formatLabel(b.format, b.items.length) || 'Group')}</span>` : nm(b.items[0])}</div>${arrows(`data-b="${bi}"`, bi, bs.length)}</div>
    ${b.items.length > 1 ? b.items.map((it, ii) => `<div class="ro-row sub"><div class="ro-t">${nm(it)}</div>${arrows(`data-b="${bi}" data-i="${ii}"`, ii, b.items.length)}</div>`).join('') : ''}</div>`).join('')}</div>
    <button type="button" class="btn primary gap" data-act="close-sheet">Done</button>`);
}

// ---------- exercise picker ----------
async function openPicker(mode) {
  if (!(await C.loadLibrary())) return C.toast('The exercise library needs a connection the first time.');
  B.pick = { mode, q: '', type: '', muscle: mode === 'change' ? exOf(at().it.id)?.muscle || '' : '', sel: [] };
  show(pickSheet);
}
function pickSheet() {
  const s = B.pick, L = C.library(), mine = store.exercises.length;
  sheet(`<h2>${s.mode === 'change' ? 'Change exercise' : 'Add exercises'}</h2>
    <input class="input gap" id="bd-q" aria-label="Search exercises" placeholder="Search exercises or equipment" autocomplete="off" value="${h(s.q)}">
    <div class="scroller" id="bd-types">${[['', 'All types'], ...L.types.map(t => [t.key, t.label]), ...(mine ? [['mine', 'Yours']] : [])].map(([k, l]) => `<button type="button" class="chip ${s.type === k ? 'on' : ''}" data-act="bd-type" data-v="${h(k)}">${h(l)}</button>`).join('')}</div>
    <div class="scroller" id="bd-muscles">${['', ...L.muscles].map(m => `<button type="button" class="chip ${s.muscle === m ? 'on' : ''}" data-act="bd-muscle" data-v="${h(m)}">${m ? h(m) : 'All muscles'}</button>`).join('')}</div>
    <div id="bd-list" class="gap">${pickList()}</div>
    <div class="bd-links"><button type="button" class="link" data-act="bd-ex-new">Create your own exercise</button>${mine ? '<button type="button" class="link" data-act="bd-ex-mine">Manage yours</button>' : ''}</div>
    <div id="bd-foot">${pickFoot()}</div>`);
  document.querySelectorAll('#bd-types .on, #bd-muscles .on').forEach(c => c.scrollIntoView({ inline: 'center', block: 'nearest' }));
}
function pickList() {
  const s = B.pick, L = C.library(), q = s.q.trim().toLowerCase().split(/\s+/).filter(Boolean), avoid = B.p.cautions;
  const list = L.exercises.filter(e => (!s.muscle || e.muscle === s.muscle) && (!s.type || (s.type === 'mine' ? e.mine : e.type.includes(s.type))) && q.every(w => `${e.name} ${e.muscle} ${e.equip}`.toLowerCase().includes(w)));
  const bad = e => (e.flags || []).some(f => avoid.includes(f)) ? 1 : 0;
  list.sort((a, b) => bad(a) - bad(b));
  if (!list.length) return '<p class="empty">No match. Try fewer words, or create it below.</p>';
  return list.slice(0, 120).map(e => { const n = s.sel.indexOf(e.id); return `<button type="button" class="item bd-ex ${n >= 0 ? 'on' : ''}" ${s.mode === 'change' ? '' : `aria-pressed="${n >= 0}"`} data-act="bd-pick" data-ex="${h(e.id)}"><span>${h(e.name)}<br><span class="note">${h([e.muscle, e.equip].filter(Boolean).join(', '))}</span></span>${s.mode === 'change' ? '' : `<span class="box">${n >= 0 ? C.ICON.check : ''}</span>`}</button>`; }).join('');
}
function pickFoot() {
  const s = B.pick, n = s.sel.length; if (s.mode === 'change' || !n) return '';
  return `<div class="bd-foot"><button type="button" class="btn primary" data-act="bd-pick-add">Add ${n === 1 ? 'exercise' : `${n} exercises`}</button>${n > 1 && s.mode === 'add' ? `<button type="button" class="btn" data-act="bd-pick-join">As a ${formatLabel('superset', n).toLowerCase()}</button>` : ''}</div>`;
}
const repaintPick = () => { $('bd-list').innerHTML = pickList(); $('bd-foot').innerHTML = pickFoot(); };

function exSheet() {
  const L = C.library(), pick = (id, label, opts) => `<label class="field"><span>${label}</span><select class="input" id="${id}">${opts.map(([v, l]) => `<option value="${h(v)}">${h(l)}</option>`).join('')}</select></label>`;
  sheet(`<h2>Your exercise</h2><div class="stack gap"><label class="field"><span>Name</span><input class="input" id="bx-name" autocomplete="off" value="${h(B.pick.q)}"></label>
    ${pick('bx-muscle', 'Main muscle', L.muscles.map(m => [m, m]))}${pick('bx-type', 'Category', L.types.map(t => [t.key, t.label]))}
    <div class="two">${pick('bx-kind', 'Type', [['compound', 'Main lift'], ['isolation', 'Accessory'], ['other', 'Other']])}${pick('bx-track', 'Log', [['load', 'Weight'], ['reps', 'Reps only'], ['time', 'Time']])}</div>
    <label class="field"><span>Equipment</span><input class="input" id="bx-equip" autocomplete="off" placeholder="Cable, dumbbell…"></label>
    <button type="button" class="btn primary" data-act="bd-ex-save">Save exercise</button><button type="button" class="btn" data-act="bd-ex-back">Back to the list</button></div>`);
}
const mineSheet = () => sheet(`<h2>Your exercises</h2><p class="note">Removing one leaves it in programs that already use it.</p><div class="gap">${store.exercises.map(e => `<div class="row item"><span>${h(e.name)}<br><span class="note">${h(e.muscle)}</span></span><button type="button" class="link quiet" data-act="bd-ex-del" data-ex="${h(e.id)}">Remove</button></div>`).join('') || '<p class="empty">None left.</p>'}</div><button type="button" class="btn gap" data-act="bd-ex-back">Back to the list</button>`);

// ---------- share, cloud copy ----------
const fileName = p => (String(p.title).normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 50) || 'program');
const shareSheet = () => sheet(`<h2>Share</h2><p class="note">Your phone's share menu opens next, so you choose where the file goes.</p><div class="stack gap">
    <button type="button" class="btn" data-act="bd-xlsx">Excel file</button><button type="button" class="btn" data-act="bd-pdf">PDF</button>
    <button type="button" class="btn" data-act="bd-cloud-one">Copy for my cloud</button></div>
    <p class="note gap">Excel has a tab for each week, with space to log. The PDF is for reading or printing. The cloud copy is the one the app can open again.</p>`);
const bundle = list => JSON.stringify({ app: 'aurum', kind: 'programs', exportedAt: new Date().toISOString(), programs: list, exercises: store.exercises }, null, 1);

export function cloudSection() {
  const list = ownPrograms(), at = Number(store.state.cloudAt) || 0, changed = list.some(p => (Number(p.updated) || 0) > at);
  return `<section class="sec"><h2>Cloud copy</h2><div class="stack sec-body">
    <p class="note">Your programs are saved on this phone only. Keep a copy in iCloud Drive, Google Drive, Dropbox or any other app in your share menu, and open it here on a new phone.</p>
    ${list.length ? `<button type="button" class="btn" data-act="bd-cloud">Save a copy to my cloud</button><p class="note">${!at ? 'No copy yet.' : changed ? `You have changes since your last copy on ${new Date(at).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}.` : 'Your last copy is up to date.'}</p>` : ''}
    <label class="btn">Open a copy<input type="file" accept=".json,application/json" id="bd-open" hidden></label></div></section>`;
}
/** Takes in programs and exercises from a cloud copy or a backup. Returns how many programs came in. */
export function takeIn(data, ask = true) {
  if (!data || data.app !== 'aurum' || !Array.isArray(data.programs)) throw new Error('That isn’t a copy of programs from this app.');
  const good = []; for (const raw of data.programs.slice(0, 200)) { try { good.push(normal(validateProgram(raw))); } catch {} }
  store.exercises = mergeExercises(data.exercises);
  let n = 0;
  for (const p of good) {
    if (!String(p.id).startsWith('own-')) p.id = 'own-' + uid(); // never lands on top of a coach's program
    const have = store.myPrograms[p.id];
    if (have && ask && JSON.stringify({ ...have, updated: 0 }) !== JSON.stringify({ ...p, updated: 0 }) && !confirm(`“${have.title}” is already on this phone. Replace it with the copy in this file?`)) continue;
    p.updated = Number(p.updated) || Date.now(); store.saveMyProgram(p); n++;
    if (store.program?.id === p.id && !store.draft) { store.program = p; if (store.state.week > p.weeks.length) store.patchState({ week: p.weeks.length }); }
  }
  C.addMine();
  return n;
}
const txt = (v, n) => String(v ?? '').slice(0, n);
function mergeExercises(list) {
  const by = Object.fromEntries(store.exercises.map(e => [e.id, e]));
  for (const e of arr(list).slice(0, 500)) {
    if (!e || typeof e !== 'object' || !e.name) continue;
    const id = 'custom-' + String(e.id ?? '').replace(/^custom-/, '').replace(/[^\w-]+/g, '-').slice(0, 60);
    by[id] = { id, name: txt(e.name, 100), muscle: txt(e.muscle, 40), type: arr(e.type).slice(0, 8).map(t => txt(t, 20).replace(/[^\w-]/g, '')), equip: txt(e.equip, 60), kind: ['compound', 'isolation', 'other'].includes(e.kind) ? e.kind : 'other', track: ['load', 'reps', 'time'].includes(e.track) ? e.track : 'load', flags: [], cue: '', mine: true };
  }
  return Object.values(by);
}

// ---------- what the Programs tab shows ----------
export function ownSection() {
  const list = ownPrograms(), act = store.program?.id;
  return `<section class="sec"><h2>Built by you</h2><div class="rows">${list.map(p => `<div class="row"><div>${h(p.title)}<p class="note">${plural(p.weeks.length, 'week')}, ${plural(p.days.length, 'workout')} a week${p.id === act ? ', active now' : ''}</p></div>
      <div class="bd-links"><button type="button" class="link" data-act="bd-open" data-id="${h(p.id)}">Edit</button>${p.id === act ? '' : `<button type="button" class="btn small" data-act="switch-prog" data-id="${h(p.id)}">Use</button>`}</div></div>`).join('')}</div>
    <div class="sec-body"><button type="button" class="btn ${list.length ? '' : 'primary'}" data-act="bd-new">Build a program</button>${list.length ? '' : '<p class="note gap">Make your own workouts from the exercise library, with supersets, drop sets, RPE and week-by-week changes.</p>'}</div></section>`;
}

// ---------- events ----------
const move = (a, i, d) => { const j = i + d; if (j < 0 || j >= a.length) return false; [a[i], a[j]] = [a[j], a[i]]; return true; };
const again = () => { save(); C.redraw(); redrawSheet?.(); };
const close = () => { redrawSheet = null; B.pick = null; C.closeSheet(); save(); C.redraw(); };
const dayCopy = d => { const c = clone(d); c.id = 'd' + uid(); return c; };
export function openBuilder(id) {
  const p = store.myPrograms[id]; if (!p?.own) return;
  if (store.draft && store.program?.id === id) return C.toast('Finish your workout first, then edit this program.');
  Object.assign(B, { p: normal(clone(p)), tab: 'days', day: 0, item: null, open: new Set() });
  C.loadLibrary().then(() => B.p && !document.querySelector('.sheet') && !document.activeElement?.dataset.bd && C.redraw());
  C.redraw(); window.scrollTo(0, 0);
}
export function closeBuilder() { save(); B.p = null; redrawSheet = null; }

/** Weeks were added or removed: keep each exercise's week changes on the right week. */
function shiftWeeks(map) {
  B.p.weeks.forEach((w, i) => { w.week = i + 1; });
  B.p.days.forEach(d => d.blocks.forEach(b => b.items.forEach(it => {
    if (!it.byWeek) return;
    const out = {}; for (const [k, v] of Object.entries(it.byWeek)) for (const n of map(Number(k))) out[n] = clone(v);
    if (Object.keys(out).length) it.byWeek = out; else delete it.byWeek;
  })));
}
function addPicked(join) {
  const s = B.pick, items = [];
  for (const id of s.sel) { const it = itemFrom(exOf(id)); items.push(it); }
  const d = day();
  if (s.mode === 'group') d.blocks[B.group].items.push(...items);
  else if (join) d.blocks.push({ title: '', format: 'superset', rest: 90, notes: '', items });
  else d.blocks.push(...items.map(it => ({ title: '', format: 'straight', notes: '', items: [it] })));
  if (s.mode === 'group' && d.blocks[B.group].format === 'straight') d.blocks[B.group].format = 'superset';
  close(); C.toast(`${plural(items.length, 'exercise')} added. Tap one to set it up.`);
}
async function send(make, name, type) {
  let blob; try { blob = make(); } catch { return C.toast('That file could not be made.'); }
  return C.shareFile(new File([blob], name, { type }));
}

export function builderClick(a, el, e) {
  const ds = el.dataset, p = B.p, i = Number(ds.i), d = p && day();
  switch (a) {
    case 'bd-new': B.fresh = { name: '', days: 3, weeks: 4 }; show(newSheet); break;
    case 'bd-new-days': case 'bd-new-weeks': B.fresh.name = $('bd-new-name').value; B.fresh[a.slice(7)] = Number(ds.v); newSheet(); break;
    case 'bd-create': {
      const f = B.fresh, id = 'own-' + uid();
      store.saveMyProgram(normal({ id, title: $('bd-new-name').value.trim().slice(0, 80) || 'My program', subtitle: '', units: store.program?.units === 'kg' ? 'kg' : 'lb', updated: Date.now(),
        weeks: Array.from({ length: f.weeks }, (_, k) => makeWeek(k, f.weeks === 1)), days: Array.from({ length: f.days }, (_, k) => newDay(k + 1)) }));
      redrawSheet = null; C.closeSheet(); openBuilder(id); break;
    }
    case 'bd-open': openBuilder(ds.id); break;
    case 'bd-done': closeBuilder(); C.done(); break;
    case 'bd-tab': B.tab = ds.v; C.redraw(); break;
    case 'bd-use':
      if (!lifts(p)) { C.toast('Add at least one exercise first.'); break; }
      save(); C.use(clone(p)).then(ok => { if (ok) { B.p = null; C.redraw(); } }); break;

    case 'bd-day': B.day = i; C.redraw(); break;
    case 'bd-day-add': if (p.days.length >= 7) { C.toast('Seven workouts a week is the most.'); break; }
      p.days.push(newDay(p.days.length + 1)); B.day = p.days.length - 1; save(); C.redraw(); break;
    case 'bd-day-sheet': show(daySheet); break;
    case 'bd-day-mv': { const k = p.days.indexOf(d); if (move(p.days, k, Number(ds.d))) B.day = k + Number(ds.d); again(); break; }
    case 'bd-day-copy': if (p.days.length >= 7) { C.toast('Seven workouts a week is the most.'); break; }
      { const c = dayCopy(d); c.name = `${d.name || 'Workout'} copy`; p.days.splice(p.days.indexOf(d) + 1, 0, c); B.day = p.days.indexOf(c); close(); break; }
    case 'bd-day-del': if (e.detail === 'held' || confirm(`Delete ${d.name}?`)) { p.days.splice(p.days.indexOf(d), 1); B.day = Math.max(0, B.day - 1); close(); } break;

    case 'bd-add': openPicker('add'); break;
    case 'bd-group-add': openPicker('group'); break;
    case 'bd-change': openPicker('change'); break;
    case 'bd-type': case 'bd-muscle': {
      const k = a.slice(3); B.pick[k] = ds.v;
      el.parentElement.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === el)); repaintPick(); break;
    }
    case 'bd-pick': {
      const s = B.pick, id = ds.ex;
      if (s.mode === 'change') {
        const { it } = at(), n = itemFrom(exOf(id)); n.id = freeId(id, it);
        Object.assign(it, { id: n.id, name: n.name, kind: n.kind }); if (it.track !== n.track) { it.track = n.track; it.reps = n.reps; }
        B.pick = null; save(); C.redraw(); show(itemSheet); break;
      }
      const at0 = s.sel.indexOf(id); if (at0 >= 0) s.sel.splice(at0, 1); else s.sel.push(id);
      const on = at0 < 0; el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); el.querySelector('.box').innerHTML = on ? C.ICON.check : '';
      $('bd-foot').innerHTML = pickFoot(); break;
    }
    case 'bd-pick-add': addPicked(false); break;
    case 'bd-pick-join': addPicked(true); break;
    case 'bd-ex-new': exSheet(); break;
    case 'bd-ex-mine': mineSheet(); break;
    case 'bd-ex-back': pickSheet(); break;
    case 'bd-ex-del': store.exercises = store.exercises.filter(q => q.id !== ds.ex); C.addMine(); B.pick.sel = B.pick.sel.filter(q => q !== ds.ex); mineSheet(); break;
    case 'bd-ex-save': {
      const name = $('bx-name').value.trim(); if (!name) { C.toast('Give it a name first.'); break; }
      const v = k => $('bx-' + k).value, id = 'custom-' + (name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || uid());
      if (store.exercises.some(q => q.id === id)) { C.toast('You already have an exercise with that name.'); break; }
      store.exercises = mergeExercises([{ id, name, muscle: v('muscle'), type: [v('type')], kind: v('kind'), track: v('track'), equip: v('equip').trim() }]);
      C.addMine(); Object.assign(B.pick, { q: '', type: 'mine', muscle: '' });
      if (B.pick.mode !== 'change') B.pick.sel.push(id);
      pickSheet(); C.toast('Saved to your exercises.'); break;
    }

    case 'bd-item': B.item = [Number(ds.b), i]; for (const k of [...B.open]) if (k.startsWith('i-')) B.open.delete(k); show(itemSheet, el.getBoundingClientRect()); break;
    case 'bd-item-copy': { const { it, b, ii, bi } = at(), c = clone(it); c.id = freeId(c.id); if (b.items.length > 1) b.items.splice(ii + 1, 0, c); else d.blocks.splice(bi + 1, 0, { ...clone(b), items: [c] }); close(); break; }
    case 'bd-item-del': { const { b, bi, ii } = at(); b.items.splice(ii, 1); if (!b.items.length) d.blocks.splice(bi, 1); close(); break; }
    case 'bd-join': { const { b, bi } = at(), n = d.blocks.splice(bi + 1, 1)[0]; b.items.push(...n.items); b.format = n.items.length > 1 && n.format !== 'straight' ? n.format : 'superset'; b.rest = n.rest || b.rest || 90; if (n.notes) b.notes = [b.notes, n.notes].filter(Boolean).join(' '); close(); break; }
    case 'bd-split': { const { b, bi, ii } = at(), it = b.items.splice(ii, 1)[0]; d.blocks.splice(bi + 1, 0, { title: '', format: 'straight', notes: '', items: [it] }); if (b.items.length < 2) { b.format = 'straight'; delete b.rest; } close(); break; }
    case 'bd-group': B.group = Number(ds.b); show(groupSheet, el.getBoundingClientRect()); break;
    case 'bd-ungroup': { const b = d.blocks[B.group]; d.blocks.splice(B.group, 1, ...b.items.map(it => ({ title: '', format: 'straight', notes: '', items: [it] }))); close(); break; }
    case 'bd-group-del': d.blocks.splice(B.group, 1); close(); break;
    case 'bd-rehab-add': { const free = p.rehab.filter(r => r.phases.length), used = new Set(d.blocks.flatMap(b => b.items).map(q => q.rehab)), r = free.find(q => !used.has(q.id));
      if (!r) { C.toast('Every rehab plan is already in this workout.'); break; }
      d.blocks.push({ title: '', format: 'straight', notes: '', items: [{ rehab: r.id }] }); save(); C.redraw(); break; }
    case 'bd-order': show(orderSheet); break;
    case 'bd-mv': { const b = Number(ds.b); if (ds.i === undefined) move(d.blocks, b, Number(ds.d)); else move(d.blocks[b].items, i, Number(ds.d)); again(); break; }

    case 'bd-set': setP(p, ds.k, ds.t === 'n' ? Number(ds.v) : ds.v); again(); break;
    case 'bd-tech': { const { it } = at(); if (ds.v) it.technique = { drops: 2, ...it.technique, type: ds.v }; else delete it.technique; again(); break; }
    case 'bd-warm': at().it.warmup = parseWarm('50x8,70x5,85x2'); again(); break;

    case 'bd-week': B.week = i; show(weekSheet); break;
    case 'bd-week-add': { if (p.weeks.length >= 52) break; p.weeks.push(makeWeek(p.weeks.length)); save(); C.redraw(); break; }
    case 'bd-week-copy': { if (p.weeks.length >= 52) break; const k = B.week + 1; p.weeks.splice(k, 0, clone(p.weeks[B.week])); shiftWeeks(n => (n < k ? [n] : n === k ? [n, n + 1] : [n + 1])); close(); break; }
    case 'bd-week-del': { const k = B.week + 1; p.weeks.splice(B.week, 1); shiftWeeks(n => (n < k ? [n] : n === k ? [] : [n - 1])); close(); break; }

    case 'bd-row-add': {
      const key = ds.p.split('.').pop(), list = getP(p, ds.p), r = clone(NEWROW[key]);
      if (key === 'rehab') r.id = 'r' + uid(); if (key === 'painKeys') r.key = 'k' + uid(); if (key === 'phases') r.phase = list.length + 1;
      list.push(r); save(); C.redraw();
      [...document.querySelectorAll(`[data-bd^="${ds.p}.${list.length - 1}."]`)][0]?.focus(); break;
    }
    case 'bd-row-del': {
      const list = getP(p, ds.p), gone = list.splice(i, 1)[0], all = p.days.flatMap(q => q.blocks.flatMap(b => b.items));
      if (ds.p === 'painKeys') all.forEach(it => { if (it.pain) { it.pain = it.pain.filter(k => k !== gone.key); if (!it.pain.length) delete it.pain; } });
      if (ds.p.endsWith('.phases')) list.forEach((ph, k) => { ph.phase = k + 1; });
      if (ds.p === 'rehab' || (ds.p.endsWith('.phases') && !list.length)) { const rid = ds.p === 'rehab' ? gone.id : p.rehab[Number(ds.p.split('.')[1])].id; p.days.forEach(q => { q.blocks.forEach(b => { b.items = b.items.filter(it => it.rehab !== rid); }); q.blocks = q.blocks.filter(b => b.items.length); }); }
      save(); C.redraw(); break;
    }

    case 'bd-copy': { save(); const c = clone(p); c.id = 'own-' + uid(); c.title = `${p.title} copy`.slice(0, 90); c.updated = Date.now(); c.days.forEach(q => { q.id = 'd' + uid(); }); store.saveMyProgram(c); openBuilder(c.id); C.toast('Duplicated. You are editing the copy.'); break; }
    case 'bd-delete':
      if (store.program?.id === p.id) { C.toast('This is your active program. Switch to another one first.'); break; }
      if (e.detail === 'held' || confirm(`Delete “${p.title}” from this phone?`)) { store.removeMyProgram(p.id); B.p = null; C.done(); C.toast('Program deleted.'); } break;

    case 'bd-share': save(); show(shareSheet); break;
    case 'bd-xlsx': case 'bd-pdf':
      if (!lifts(p)) { C.toast('Add at least one exercise first.'); break; }
      if (a === 'bd-xlsx') send(() => programXlsx(p), `${fileName(p)}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      else send(() => programPdf(p, C.ICON.mark), `${fileName(p)}.pdf`, 'application/pdf'); break;
    case 'bd-cloud-one': send(() => bundle([p]), `${fileName(p)}-${today()}.json`, 'application/json'); break;
    case 'bd-cloud': { const t = Date.now(); send(() => bundle(ownPrograms()), `the-s-method-programs-${today()}.json`, 'application/json').then(ok => { if (ok) { store.patchState({ cloudAt: t }); C.redraw(); } }); break; }
    default: return false;
  }
  return true;
}

const LIMIT = { sets: [1, 20], rest: [0, 900], drops: [1, 6], fromWeek: [1, 104] };
function value(el) {
  const v = el.value;
  switch (el.dataset.t) {
    case 'n': { if (v === '') return ''; const n = Number(v), lim = LIMIT[el.dataset.bd.split('.').pop()]; return !Number.isFinite(n) ? '' : lim ? Math.min(lim[1], Math.max(lim[0], Math.round(n))) : Math.max(0, n); }
    case 'warm': { const w = parseWarm(v); return w.length ? w : ''; }
    case 'lines': return v.split('\n').map(q => q.trim()).filter(Boolean);
    default: return v.slice(0, 2000);
  }
}
const prune = path => { // an emptied week change leaves nothing behind
  const m = path.match(/^(days\.\d+\.blocks\.\d+\.items\.\d+)\.byWeek\.(\d+)/); if (!m) return;
  const it = getP(B.p, m[1]); if (it.byWeek?.[m[2]] && !Object.keys(it.byWeek[m[2]]).length) delete it.byWeek[m[2]];
  if (it.byWeek && !Object.keys(it.byWeek).length) delete it.byWeek;
};
export function builderInput(el) {
  if (el.id === 'bd-q' && B.pick) { B.pick.q = el.value; repaintPick(); return true; }
  const path = el.dataset?.bd; if (!path || !B.p) return false;
  if (el.type === 'checkbox') return true;
  let v = value(el);
  if (path === 'title') v = v.trim() || 'My program';
  if (/^days\.\d+\.name$/.test(path) && !v.trim()) v = `Day ${Number(path.split('.')[1]) + 1}`;
  setP(B.p, path, v); prune(path); save();
  if (path === 'title') { const t = document.querySelector('.bd-title'); if (t) t.textContent = v; }
  return true;
}
export function builderChange(el) {
  const path = el.dataset?.bd; if (!path || !B.p) return false;
  if (el.type === 'checkbox') {
    if (el.dataset.t === 'in') { const l = arr(getP(B.p, path)), k = el.dataset.v, n = el.checked ? [...new Set([...l, k])] : l.filter(q => q !== k); setP(B.p, path, n.length || path === 'cautions' ? n : ''); }
    else setP(B.p, path, el.checked || '');
    save();
  } else if (el.dataset.t === 'n' && el.value !== '') el.value = getP(B.p, path) ?? '';
  return true;
}
document.addEventListener('toggle', e => { const k = e.target?.dataset?.bfold; if (k) e.target.open ? B.open.add(k) : B.open.delete(k); }, true);
