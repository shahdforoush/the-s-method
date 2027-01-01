import { warmText } from './warmups.js';
import { growFrom } from './motion.js';
if (window.top !== window.self) { document.body.textContent = 'Open The S Method in its own window.'; throw new Error('The S Method does not run inside another page.'); }
import {
  store, today, isoDate, parseDate, fmtDate, validateProgram, weekInfo, resolveDay, nextDay,
  daysDoneInWeek, lastEntry, repRange, e1rm, decodeProgram, rpeFor, toRpe, formatLabel,
  blockLetter as L, slotKey, techLabel, resolveItem, pctTarget, unitFor, entryUnit, convert, carry, useMuscles,
} from './store.js';
import { lineChart } from './chart.js';
import { initBuilder, building, builderView, builderClick, builderInput, builderChange, openBuilder, closeBuilder, ownSection, cloudSection, takeIn } from './builder.js';
import { warmBank } from './foodbank.js';
import { initFood, foodView, foodClick, foodInput, foodChange, foodGoal, reviewCheckin, resetFood } from './food.js';

const BUILT_IN = 'programs/return-to-training-4-day.json';
const $view = document.getElementById('view');
const $tabbar = document.getElementById('tabbar');
const $overlay = document.getElementById('overlay');
const $toast = document.getElementById('toast');

const ui = { tab: 'today', dayPick: null, programWeek: null, progressEx: null, swap: null, autoDone: null, lastEx: null };
const RPE_OPTS = ['5', '6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10'];
const REASONS = ['Pain or discomfort', 'Equipment busy', 'Not available', 'Preference'];
const CAUTION_SHORT = { grip: 'Forearm', 'shoulder-ext': 'Shoulder', 'shoulder-stretch': 'Shoulder', overhead: 'Overhead', spine: 'Low back', knee: 'Knee', impact: 'Impact' };

// ---------- Utilities ----------
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => (v === '' || v === null || v === undefined || isNaN(Number(v)) ? null : Number(v));
const fmt = (n, d = 1) => (n === null || n === undefined || isNaN(n) ? '–' : (Math.round(n * 10 ** d) / 10 ** d).toString());
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const roundTo = (x, step) => Math.round(x / step) * step;
const fmtSecs = s => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}s`);
const fmtClock = ms => {
  const s = Math.max(0, Math.floor(ms / 1000)), hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
  return hh ? `${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${mm}:${String(ss).padStart(2, '0')}`;
};
const plain = s => h(String(s ?? '').replace(/\s+·\s+/g, ', '));
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');
const isMain = s => !s.t || s.t === 'set';
const rpeOf = s => (s.rpe !== undefined && s.rpe !== '' ? s.rpe : s.rir !== undefined && s.rir !== '' && s.rir !== null ? String(10 - Number(s.rir)) : '');

function toast(msg) {
  $toast.textContent = msg;
  $toast.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => $toast.classList.remove('show'), 2400);
}

const ICON = {
  today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4M9 15l2 2 4-3.5"/></svg>',
  program: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>',
  library: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4.5h4v15H5zM10 4.5h4v15h-4z"/><path d="M15.2 5.3l3.8-1 3 14.5-3.8 1z"/></svg>',
  progress: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18l5-6 4 3 7-9"/><path d="M4 21h16"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 8h9M19 8h1M4 16h1M11 16h9"/><circle cx="16" cy="8" r="2.5"/><circle cx="8" cy="16" r="2.5"/></svg>',
  food: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3.5v17M4 3.5v5a3 3 0 0 0 6 0v-5M17 20.5v-7M17 13.5c-2 0-3-2.2-3-5s1.300-5 3-5z"/></svg>',
  left: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 5l-7 7 7 7"/></svg>',
  right: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9.500 5l7 7-7 7"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  swap: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h12l-3.5-3.5M17 17H5l3.5 3.5"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M7 5l12 7-12 7z"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  up: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  mark: '<svg class="mark" viewBox="370 224 620 652" fill="currentColor" fill-rule="evenodd" role="img" aria-label="The S Method"><path d="M449.5 853.5L451.5 852.2L470.9 826.5L478.0 818.5L482.5 811.5L508.2 778.5L494.5 765.7L486.5 755.6L482.0 748.5L475.0 731.5L472.2 717.5L471.5 708.2L444.5 708.1L374.7 710.5L375.2 721.5L378.1 745.5L385.3 770.5L388.0 775.5L389.5 780.5L391.9 784.5L393.1 788.5L395.0 790.5L397.0 795.5L399.0 797.5L404.5 807.5L406.5 809.3L415.0 821.5L417.5 823.3L426.5 834.1L441.3 847.5L448.5 852.8ZM982.7 870.5L984.1 868.5L983.2 866.5L984.1 863.5L983.2 861.5L983.9 858.5L983.0 856.5L984.0 852.5L982.5 850.0L976.5 847.1L971.5 842.1L967.5 841.3L954.5 841.8L946.0 833.5L944.5 830.9L940.5 828.0L936.5 827.2L931.5 829.0L927.5 831.4L925.5 834.0L920.5 837.9L912.5 837.9L904.5 836.9L880.5 829.8L871.5 826.0L862.5 821.0L855.5 819.2L848.5 818.0L836.5 817.5L820.5 819.9L817.5 820.2L816.9 819.5L819.0 804.5L820.9 798.5L825.0 766.5L825.0 748.5L823.0 742.5L823.3 741.5L829.5 737.6L833.8 732.5L839.8 720.5L842.0 711.5L841.9 700.5L840.0 682.5L837.9 674.5L836.0 670.5L833.6 668.5L833.8 667.5L841.1 651.5L854.0 629.5L861.5 624.0L867.5 617.2L871.5 613.9L878.5 610.0L883.5 605.2L888.9 599.5L895.7 590.5L899.5 583.2L906.5 584.0L913.5 586.9L926.5 589.9L941.5 590.9L960.5 586.9L974.5 580.0L981.5 574.7L982.9 567.5L982.8 544.5L981.8 531.5L978.5 521.5L974.6 512.5L972.0 508.5L971.0 504.5L959.9 484.5L950.5 476.0L943.5 472.0L926.5 470.0L922.5 470.1L920.5 471.0L912.3 481.5L911.6 485.5L915.0 491.5L912.2 494.5L912.0 496.5L913.1 498.5L915.5 500.0L919.5 499.9L922.5 498.0L929.5 496.1L937.5 497.8L940.5 497.0L944.3 494.5L945.1 495.5L947.0 502.5L947.8 511.5L943.6 534.5L940.5 532.0L931.5 530.2L924.5 530.1L918.5 531.9L916.5 531.8L906.5 525.2L892.5 521.1L882.5 521.1L872.5 524.2L869.5 521.2L865.5 520.0L856.9 515.5L854.2 511.5L852.8 504.5L859.0 498.5L861.9 488.5L863.0 481.5L863.0 474.5L861.7 467.5L858.7 459.5L854.2 454.5L846.5 451.2L840.5 446.0L837.5 445.4L827.5 445.0L819.5 446.2L810.5 450.0L804.5 454.0L800.1 458.5L799.2 462.5L800.0 466.5L796.2 473.5L795.9 481.5L792.0 487.5L792.0 490.5L794.5 494.3L793.5 500.9L784.5 501.9L773.6 491.5L764.5 487.0L761.5 486.3L753.5 485.0L742.5 485.0L728.5 487.9L720.5 483.1L712.5 482.2L701.5 484.7L702.9 477.5L702.0 456.5L703.5 448.7L706.9 450.5L706.1 453.5L707.5 455.9L711.5 455.8L714.5 454.0L716.5 456.0L720.5 456.0L722.0 460.5L724.0 463.5L725.5 465.0L728.5 466.0L730.5 464.7L731.0 463.5L730.9 461.5L729.2 458.5L728.7 454.5L733.4 452.5L735.0 450.5L735.9 447.5L734.9 441.5L731.9 433.5L727.5 429.3L723.5 427.1L716.5 425.8L712.5 424.1L705.5 423.1L699.5 424.4L695.5 427.0L691.1 431.5L687.0 437.5L684.0 439.5L676.0 451.5L673.0 454.5L669.0 460.5L667.9 463.5L666.0 465.5L658.3 482.5L655.9 494.5L654.2 497.5L653.2 501.5L653.5 507.5L654.1 509.5L662.0 518.5L668.5 524.5L667.5 525.0L656.5 523.9L641.5 521.0L590.5 516.0L575.5 513.0L565.5 512.0L551.5 509.0L543.5 506.0L537.5 504.9L526.5 500.6L522.5 498.0L512.5 493.9L501.5 485.8L499.5 483.1L494.0 478.5L486.0 467.5L482.0 459.5L478.3 445.5L476.6 427.5L477.1 415.5L479.1 401.5L482.3 391.5L484.8 387.5L486.1 383.5L497.5 368.0L499.5 366.9L505.5 360.1L520.5 349.0L541.5 338.0L564.5 330.1L579.5 327.0L606.5 324.0L627.5 324.1L652.5 327.0L658.5 329.0L665.5 330.0L672.5 332.9L678.5 334.2L701.5 345.0L713.5 353.2L721.5 360.0L731.4 370.5L733.0 373.5L736.0 376.5L742.5 388.3L747.0 398.5L749.1 407.5L750.5 408.2L769.5 407.9L796.5 406.0L802.4 399.5L833.0 359.5L829.0 349.5L820.9 333.5L810.0 316.5L798.9 302.5L783.5 287.1L767.5 274.1L760.5 270.0L757.5 267.1L754.5 266.0L743.5 259.1L733.5 254.9L731.5 253.1L709.5 244.2L685.5 237.2L676.5 235.8L666.5 233.1L639.5 230.1L611.5 229.1L570.5 233.0L559.5 235.9L550.5 237.0L542.5 239.8L535.5 241.0L524.5 244.3L519.5 246.8L513.5 248.4L508.5 251.0L504.5 252.1L481.5 263.1L468.5 271.0L466.5 272.9L463.5 274.2L448.5 285.2L430.5 301.3L415.0 319.5L408.1 329.5L407.0 332.5L405.0 334.5L393.2 357.5L392.0 362.5L389.0 368.5L387.8 374.5L385.1 381.5L382.1 395.5L380.1 414.5L380.0 434.5L382.0 459.5L385.2 476.5L388.0 484.5L389.1 490.5L391.9 496.5L393.1 501.5L404.0 523.5L406.8 526.5L411.5 534.2L425.9 550.5L442.5 564.9L459.5 576.0L472.5 582.8L477.5 584.3L481.5 586.9L486.5 588.4L491.5 591.0L496.5 592.1L502.5 595.0L508.5 596.0L512.5 597.9L519.5 599.1L527.5 602.0L535.5 603.2L545.5 606.0L554.5 607.1L566.5 609.9L579.5 611.0L589.5 613.0L605.5 614.0L632.5 617.3L635.0 615.5L657.3 586.5L658.1 584.5L660.8 582.5L669.1 570.5L693.5 540.1L696.5 542.0L710.5 545.0L718.5 545.5L727.5 545.0L734.5 543.7L745.1 575.5L746.5 577.3L748.2 582.5L749.8 584.5L751.0 588.5L755.5 597.5L760.4 604.5L759.0 609.5L760.0 647.5L758.5 662.3L757.5 662.9L739.5 662.0L728.5 663.0L718.5 665.9L695.5 670.1L687.5 674.0L681.5 678.9L677.2 684.5L674.2 695.5L676.3 706.5L679.8 711.5L681.0 718.5L684.0 727.5L692.0 747.5L693.8 749.5L695.1 753.5L709.0 776.5L710.1 779.5L724.0 801.5L727.0 812.5L726.9 814.5L716.5 833.3L712.5 837.3L708.5 839.8L702.5 842.0L700.5 844.5L695.5 845.8L694.8 848.5L693.0 850.5L693.0 852.5L694.1 854.5L696.5 855.9L700.5 856.0L710.5 853.0L713.5 854.1L718.5 853.8L725.5 851.9L731.3 848.5L733.3 846.5L736.5 845.1L752.5 843.7L763.5 840.7L767.5 838.0L768.9 839.5L770.1 843.5L773.8 848.5L782.4 855.5L785.5 856.8L793.5 858.2L796.5 859.9L812.5 862.8L820.5 864.0L867.5 864.9L883.5 864.0L925.5 859.6L941.5 863.0L948.5 863.1L960.5 865.1L971.5 868.0L978.5 870.9L981.5 871.0ZM753.5 796.9L751.0 794.5L748.0 789.5L744.0 781.5L741.3 773.5L740.0 767.5L739.0 744.5L735.8 734.5L732.5 728.6L733.5 728.1L737.5 730.2L740.5 732.9L748.5 737.0L753.2 738.5L751.0 747.5L750.8 771.5L752.0 789.5L753.9 796.5Z"/></svg>',
};

/** How hard a week is, from its RPE targets, as a share of bar height. */
function effort(wk) {
  const n = String(wk.rpeCompound ?? rpeFor({ kind: 'compound' }, wk) ?? '').match(/\d+(\.\d+)?/g);
  if (!n) return 0.5;
  const v = n.map(Number).reduce((a, b) => a + b, 0) / n.length;
  return Math.max(0.16, Math.min(1, (v - 4.5) / 5));
}

// ---------- Exercise library ----------
let LIB = null;
async function loadLibrary() {
  if (LIB) return LIB;
  let data = null;
  try {
    const r = await fetch('library/exercises.6bbb4ea9.json');
    if (!r.ok) throw new Error();
    data = await r.json();
    localStorage.setItem('aurum.library', JSON.stringify(data));
  } catch {
    try { data = JSON.parse(localStorage.getItem('aurum.library')); } catch { data = null; }
  }
  if (data) { LIB = data; addMine(); useMuscles(id => LIB.byId[id]?.muscle || ''); }
  return LIB;
}
/** The client's own exercises sit in the library next to the coach's. */
function addMine() {
  if (!LIB) return;
  LIB.exercises = [...(store.exercises || []), ...LIB.exercises.filter(e => !e.mine)];
  LIB.byId = Object.fromEntries(LIB.exercises.map(e => [e.id, e]));
}
const typeLabel = k => LIB?.types.find(t => t.key === k)?.label || cap(k);
const cautionsFor = ex => {
  const c = new Set(store.program?.cautions || []);
  return [...new Set((ex.flags || []).filter(f => c.has(f)).map(f => CAUTION_SHORT[f] || f))];
};

// ---------- Audio (rest alert) ----------
const audio = { ctx: null, nodes: [] };
function unlockAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!audio.ctx) {
    // "transient" asks iOS to briefly duck music instead of stopping it.
    try { if (navigator.audioSession) navigator.audioSession.type = 'transient'; } catch {}
    audio.ctx = new AC();
    const b = audio.ctx.createBuffer(1, 1, 22050), src = audio.ctx.createBufferSource();
    src.buffer = b; src.connect(audio.ctx.destination); src.start(0);
  }
  if (audio.ctx.state !== 'running') audio.ctx.resume().catch(() => {});
}
['touchend', 'click'].forEach(ev => document.addEventListener(ev, unlockAudio, { capture: true, passive: true }));

function tones(at) {
  const ctx = audio.ctx, out = [];
  [[0, 880, 0.14], [0.22, 880, 0.14], [0.44, 1320, 0.34]].forEach(([dt, f, dur]) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t0 = at + dt;
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.6, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.05);
    out.push(o);
  });
  return out;
}
function cancelChime() { audio.nodes.forEach(o => { try { o.stop(); } catch {} }); audio.nodes = []; }
function scheduleChime() {
  cancelChime();
  if (!store.state.restSound || !audio.ctx || audio.ctx.state !== 'running' || !rest.end) return;
  const secs = (rest.end - Date.now()) / 1000;
  if (secs > 0.2) audio.nodes = tones(audio.ctx.currentTime + secs);
}
function chimeNow() {
  if (!store.state.restSound) return;
  unlockAudio();
  if (audio.ctx) tones(audio.ctx.currentTime + 0.05);
}

// ---------- Screen wake lock ----------
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && store.state.keepAwake && 'wakeLock' in navigator && document.visibilityState === 'visible') {
      if (!wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      }
    } else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { wakeLock = null; }
}

// ---------- Derived data ----------
function bodyweightSeries() {
  const c = store.checkins;
  return Object.keys(c).filter(d => num(c[d].bw) !== null).sort().map(d => ({ date: d, y: Number(c[d].bw) }));
}
function avgBetween(series, fromDaysAgo, toDaysAgo) {
  const now = parseDate(today()).getTime(), day = 864e5;
  const pts = series.filter(p => {
    const age = (now - parseDate(p.date).getTime()) / day;
    return age >= toDaysAgo && age < fromDaysAgo;
  });
  return pts.length ? pts.reduce((a, p) => a + p.y, 0) / pts.length : null;
}
function rollingAvg(series, window = 7) {
  return series.map(p => {
    const t = parseDate(p.date).getTime();
    const pts = series.filter(q => { const d = (t - parseDate(q.date).getTime()) / 864e5; return d >= 0 && d < window; });
    return { date: p.date, y: pts.reduce((a, q) => a + q.y, 0) / pts.length };
  });
}
function weightGuidance(rate) {
  if (rate === null) return 'Log your weight at each weekly check-in. Trends appear after two or three weeks.';
  if (rate > -0.5) return 'Losing under 0.5 lb/week. If this holds for 2 to 3 weeks, cut 100–150 kcal/day or add 2,000 steps/day. If you are very hungry, choose the steps.';
  if (rate < -2) return 'Losing over 2 lb/week. If strength is falling, add 150–200 kcal/day, mostly carbs around training.';
  return 'On track: 0.5–2 lb/week. Keep going.';
}
const elapsedMs = d => (d.pausedAt || Date.now()) - d.startedAt - (d.pausedMs || 0);

// ---------- Render root ----------
function render() {
  const p = store.program;
  if (!p) { $tabbar.classList.add('hidden'); $view.innerHTML = welcomeView(); keepAwake(false); return; }
  const draft = store.draft;
  if (ui.tab === 'session' && draft) {
    $tabbar.classList.add('hidden');
    $view.innerHTML = sessionView(p, draft);
    tickClock(); keepAwake(true);
    return;
  }
  if (ui.tab === 'session') ui.tab = 'today';
  if (!store.state.consent) { $tabbar.classList.add('hidden'); $view.innerHTML = consentView(p); keepAwake(false); return; }
  keepAwake(false);
  if (building()) { $tabbar.classList.add('hidden'); $view.innerHTML = builderView(); return; }
  $tabbar.classList.remove('hidden');
  $tabbar.innerHTML = ['today', 'food', 'program', 'programs', 'progress', 'more'].map(t =>
    `<button type="button" class="tab ${ui.tab === t ? 'on' : ''}" ${ui.tab === t ? 'aria-current="page"' : ''} data-act="tab" data-tab="${t}">${ICON[t === 'programs' ? 'library' : t]}<span>${t === 'program' ? 'Plan' : cap(t)}</span></button>`).join('');
  const views = { today: todayView, food: foodView, program: programView, programs: programsView, progress: progressView, more: moreView };
  $view.innerHTML = views[ui.tab](p);
  if (ui.tab === 'programs') loadCatalog('catalog-tab');
}

// ---------- Agreement, once per phone ----------
const askCheckinDay = () => { if (store.state.checkinDay === null || store.state.checkinDay === undefined) checkinDaySheet(true); };
const LEGAL = '<a class="link" href="privacy.html">Privacy</a> <a class="link" href="terms.html">Terms</a>';
function consentView(p) {
  return `<h1>Before you start</h1>
    <p class="lede">${h(p.title)} is ready. Please read this first.</p>
    <section class="box"><h2>Your data</h2><p class="note gap">What you log, including bodyweight, check-ins, pain ratings and food, is health information. It is saved on this phone only. Nobody sees it unless you send it. If you scan a barcode or search packaged foods, only that number or word goes to Open Food Facts.</p></section>
    <section class="box"><h2>Your health</h2><p class="note gap">This program is not medical advice. Check with a doctor first if you have a health condition, an injury, or are pregnant. Stop any exercise that causes sharp pain, chest pain or dizziness.</p></section>
    <div class="row gap legal">${LEGAL}</div>
    <button type="button" class="btn primary gap" data-act="agree">I agree to the terms and to saving my health data on this phone</button>`;
}

// ---------- Welcome ----------
function welcomeView() {
  return `<div class="welcome">
    <div class="brand">${ICON.mark}<span>The S Method</span></div>
    <h1>Your training,<br>in your pocket.</h1>
    <p class="lede">Open the program link from your coach, or import the program file they sent you.</p>
    <div class="stack">
      <button type="button" class="btn primary" data-act="import-sheet">Import program</button>
      <button type="button" class="btn" data-act="load-builtin">Load sample program</button>
    </div>
    <p class="note">Everything you log stays on this phone. To keep it from being cleared, open the Share menu in Safari and choose Add to Home Screen.</p>
  </div>`;
}

// ---------- Today ----------
const liftRow = (it, wk) => `<div class="lx"><span>${h(it.name)}${it.priority && wk.sets === 'plus' ? ' <span class="star" title="Priority lift">★</span>' : ''}</span><span class="num">${it.sets} × ${h(it.reps)}</span>${it.warmup?.length ? `<small class="lx-w num">${warmCount(it.warmup.length)} first</small>` : ''}</div>`;
const warmCount = n => `${n} warm-up set${n === 1 ? '' : 's'}`;
/** Exercises on the left, sets and reps on the right. One lettered box per block; lifts in the same box are done back to back. */
function blockCards(blocks, wk) {
  return blocks.map((b, bi) => {
    const fl = formatLabel(b.format, b.items.length);
    return `<section class="box blk" aria-label="Block ${L(bi)}"><span class="tile" aria-hidden="true">${L(bi)}</span><div>${b.items.map(it => liftRow(it, wk)).join('')}
      ${fl ? `<p class="lk">${h(fl)}${b.rest ? `, rest ${fmtSecs(b.rest)} after each round` : ''}</p>` : ''}</div></section>`;
  }).join('');
}

// Lifts and targets, block by block. Plan adds the coach's detail.
function ledger(blocks, wk, dayId) {
  return `<div class="bcards">${blocks.map((b, bi) => {
    const fl = formatLabel(b.format, b.items.length);
    return `<section class="box blk" aria-label="Block ${L(bi)}"><span class="tile" aria-hidden="true">${L(bi)}</span><div>${b.items.map(it => {
      const detail = [it.rpe ? `RPE ${h(it.rpe)}` : '', it.technique ? h(techLabel(it.technique)) : '', !fl && (it.rest || b.rest) ? `rest ${fmtSecs(it.rest || b.rest)}` : ''].filter(Boolean).join(', ');
      return `<div class="lcell">${liftRow(it, wk)}
        ${it.warmup?.length ? `<p class="lx-d num">Warm-up sets: ${warmText(it.warmup)} of your working weight</p>` : ''}
        ${detail ? `<p class="lx-d">${cap(detail)}</p>` : ''}
        ${it.notes ? `<p class="lx-d">${h(it.notes)}</p>` : ''}
        ${it.swappedFrom ? `<div class="lx-d row"><span>Swapped from ${h(it.swappedFrom)}</span><button type="button" class="link" data-act="unswap" data-key="${h(slotKey(dayId, it.slot))}">Restore</button></div>` : ''}</div>`;
    }).join('')}${fl ? `<p class="lk">${h(fl)}${b.rest ? `, rest ${fmtSecs(b.rest)} after each round` : ''}</p>` : ''}</div></section>`;
  }).join('')}</div>`;
}

function todayView(p) {
  const st = store.state, sessions = store.sessions, wk = weekInfo(p, st.week);
  const done = daysDoneInWeek(sessions, st.week);
  const day = (ui.dayPick && p.days.find(d => d.id === ui.dayPick)) || nextDay(p, sessions, st.week);
  const blocks = resolveDay(p, day, wk, st);
  const all = blocks.flatMap(b => b.items);
  const totalSets = all.reduce((a, i) => a + i.sets, 0);
  const draft = store.draft;
  const ci = store.checkins[today()];
  const weekMin = sessions.filter(s => s.week === st.week).reduce((a, s) => a + (num(s.minutes) || 0), 0);
  const rpe = rpeFor({ kind: 'compound' }, wk);

  const resume = draft ? `<section class="box now resume row"><div><h2>${h(p.days.find(d => d.id === draft.dayId)?.name)} in progress</h2>
      <p class="note num">Week ${draft.week}, ${draft.pausedAt ? 'paused at' : 'running,'} ${fmtClock(elapsedMs(draft))}</p></div>
      <button type="button" class="btn primary small" data-act="resume">Resume</button></section>` : '';

  return `
    <header class="week"><div class="week-line">${ICON.mark}<h1>Week ${st.week}<small> of ${p.weeks.length}</small></h1><span class="badge">${h(wk.block)}</span></div>
      <p class="note num">${done.size} of ${p.days.length} workouts done${weekMin ? `, ${weekMin} minutes` : ''}</p></header>
    ${resume}
    <div class="days">
      ${p.days.map(d => `<button type="button" class="day ${d.id === day.id ? 'on' : ''}" ${d.id === day.id ? 'aria-current="true"' : ''} data-act="pick-day" data-day="${h(d.id)}"><b>${h(d.name)}</b><small>${done.has(d.id) ? `${ICON.check}Done` : (n => `${n} lift${n === 1 ? '' : 's'}`)(resolveDay(p, d, wk, st).flatMap(b => b.items).length)}</small></button>`).join('')}
    </div>
    <section class="box hero">
      <h2 class="big">${h(day.name)}</h2>
      <p class="lede">${h(day.focus)}</p>
      <dl class="figs"><div><dt>Exercises</dt><dd>${all.length}</dd></div><div><dt>Sets</dt><dd>${totalSets}</dd></div>${rpe ? `<div><dt>Main lift RPE</dt><dd>${h(rpe)}</dd></div>` : ''}</dl>
      ${wk.note ? `<p class="note">${h(wk.note)}</p>` : ''}
      ${draft ? '' : !all.length ? `<p class="note">No exercises in this workout yet.</p>${p.own ? `<button type="button" class="btn primary" data-act="bd-open" data-id="${h(p.id)}">Add exercises</button>` : ''}` : `<button type="button" class="btn primary" data-act="start" data-day="${h(day.id)}">Start ${h(day.name)}</button>`}
    </section>
    ${dayWarmup(p, day).length ? `<details class="fold"><summary><span>Warm-up<small>${dayWarmup(p, day).length} drill${dayWarmup(p, day).length === 1 ? '' : 's'}, before your first set</small></span></summary><div class="fold-body"><table class="simple">${dayWarmup(p, day).map(x => `<tr><td>${h(x.drill)}<small>${h(x.phase)}</small></td><td>${h(x.dose)}</td></tr>`).join('')}</table></div></details>` : ''}
    ${all.length ? `<div class="bcards">${blockCards(blocks, wk)}</div>` : ''}

    ${checkinSection(p, ci)}

  `;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const lastCheckin = () => Object.keys(store.checkins).filter(d => store.checkins[d].saved).sort().pop() || null;
function periodStart(dow) { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() - dow + 7) % 7)); return isoDate(d); }
function checkinSection(p, ci) {
  const st = store.state;
  const wrap = (title, body) => `<section class="sec" id="checkin"><h2>${title}</h2><div class="sec-body">${body}</div></section>`;
  if (st.checkinDay === null || st.checkinDay === undefined) {
    return wrap('Weekly check-in', `<p class="note">Pick the day you'll check in each week: your bodyweight and how the week felt.</p><button type="button" class="btn gap" data-act="ci-day-sheet">Choose check-in day</button>`);
  }
  const start = periodStart(st.checkinDay), last = lastCheckin();
  const doneThis = !!last && last >= start;
  const isDay = new Date().getDay() === st.checkinDay;
  const due = !doneThis && (!st.startedOn || start >= st.startedOn);
  if (isDay || due || ui.forceCheckin || ci?.saved) {
    return wrap(isDay || doneThis || ui.forceCheckin ? 'Weekly check-in' : `Check-in due since ${DAYS[st.checkinDay]}`, checkinCard(ci));
  }
  const lc = last && store.checkins[last];
  return wrap('Weekly check-in', `<div class="row"><div><p>Next on ${DAYS[st.checkinDay]}</p>
    <p class="note num">${last ? `Last on ${fmtDate(last)}${num(lc.bw) !== null ? `, ${fmt(num(lc.bw))} ${h(p.units || 'lb')}` : ''}` : 'No check-ins yet'}</p></div>
    <button type="button" class="link" data-act="ci-now">Check in now</button></div>`);
}
function checkinDaySheet(first) {
  const cur = store.state.checkinDay;
  openSheet(`<h2>Weekly check-in day</h2><p class="note">${first ? 'Pick the day you\'ll check in each week. You can also check in on any other day from the More tab.' : 'Change the day you check in each week.'}</p>
    <div class="gap">${DAYS.map((d, i) => `<button type="button" class="item" data-act="ci-day" data-v="${i}"><span>${d}</span>${cur === i ? '<span class="end">Current</span>' : ''}</button>`).join('')}</div>`);
}

const RATINGS = [
  ['sleep', 'Sleep quality'], ['stress', 'Calm (low stress)'], ['energy', 'Energy'], ['soreness', 'Freshness (low soreness)'],
];
// Hunger is only asked of people using the food plan, because their weekly review reads it.
const ratingsFor = c => (store.nutrition || num(c?.hunger) !== null ? [...RATINGS, ['hunger', 'Fullness (low hunger)']] : RATINGS);
function checkinCard(ci) {
  const units = h(store.program.units || 'lb');
  if (ci && ci.saved && !ui.editCheckin) {
    const low = RATINGS.filter(([k]) => num(ci[k]) !== null && ci[k] <= 2).length;
    return `<div class="row"><dl class="figs"><div><dt>Today, ${units}</dt><dd>${fmt(num(ci.bw))}</dd></div></dl>
      <button type="button" class="link" data-act="edit-checkin">Edit</button></div>
      <table class="simple gap">${ratingsFor(ci).map(([k, l]) => `<tr><td>${l}</td><td>${ci[k] ? `${ci[k]} of 5` : "Not rated"}</td></tr>`).join('')}</table>
      ${low >= 2 ? '<p class="say gap">A tough week. Keep loads steady and aim for the low end of the RPE target.</p>' : ''}`;
  }
  const c = ci || {};
  return `<div class="stack">
    <label class="field"><span>Bodyweight, ${units}</span>
      <input class="input num" type="number" inputmode="decimal" step="0.1" id="ci-bw" value="${h(c.bw ?? '')}" placeholder="229.4"></label>
    <p class="note">Rate the past week from 1 (poor) to 5 (great).</p>
    ${ratingsFor(c).map(([k, l]) => `<div class="rate"><span>${l}</span>
      <div class="seg fit" role="group" aria-label="${l}">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="chip ${c[k] === n ? 'on' : ''}" aria-pressed="${c[k] === n}" data-act="rate" data-k="${k}" data-v="${n}">${n}</button>`).join('')}</div></div>`).join('')}
    <button type="button" class="btn" data-act="save-checkin">Save check-in</button>
  </div>`;
}

// ---------- Session: setup ----------
const warmRow = (wu, j) => ({ t: 'warm', n: 0, j: j + 1, pct: wu.pct, w: '', r: '', rpe: '', done: false, pw: '', pr: String(wu.reps ?? '') });
function newEntry(it, sessionId) {
  const last = lastEntry(store.sessions, it.id, sessionId);
  const lastMain = last ? last.entry.sets.filter(isMain) : [];
  const rows = [];
  const u = unitFor(it.id), was = last && entryUnit(last.entry);
  const tgt = pctTarget(store.program, it, store.sessions, u);
  if (it.track === 'load') (it.warmup || []).forEach((wu, j) => rows.push(warmRow(wu, j)));
  for (let k = 0; k < it.sets; k++) {
    const ls = lastMain[k] || lastMain[lastMain.length - 1];
    rows.push({ t: 'set', n: k + 1, w: '', r: '', rpe: '', done: false, pw: tgt?.w != null ? String(tgt.w) : carry(ls?.w, was, u), pr: ls?.r ?? '' });
  }
  const tq = it.technique;
  if (tq && it.sets) {
    for (let j = 0; j < (tq.drops || tq.extra || 1); j++) rows.push({ t: tq.type, n: it.sets, j: j + 1, w: '', r: '', rpe: '', done: false, pw: '', pr: '' });
  }
  return { u, sets: rows, pain: {} };
}

/** Switches a running exercise between lb and kg. Switching straight back restores exactly what was typed. */
function setEntryUnit(d, id, u) {
  const e = d.entries[id], from = entryUnit(e); if (from === u) return;
  const fresh = newEntry(d.items[id], d.id).sets; // suggestions, worked out again in the new unit
  e.sets.forEach(s => {
    s.pw = (isMain(s) && fresh.find(x => isMain(x) && x.n === s.n)?.pw) || '';
    if (num(s.w) === null) return;
    const back = s.o && s.o.now === s.w ? s.o.w : String(Math.round(convert(Number(s.w), from, u) * 10) / 10);
    s.o = { w: s.w, now: back }; s.w = back;
  });
  e.u = u;
}

function startSession(dayId) {
  const p = store.program, st = store.state, wk = weekInfo(p, st.week);
  const day = p.days.find(d => d.id === dayId);
  const id = uid();
  const items = {}, entries = {};
  const blocks = resolveDay(p, day, wk, st).map(b => {
    const ids = [];
    for (const it of b.items) {
      if (items[it.id]) continue;
      items[it.id] = it; entries[it.id] = newEntry(it, id); ids.push(it.id);
    }
    return { title: b.title, format: b.format, rest: b.rest, notes: b.notes, ids };
  }).filter(b => b.ids.length);
  store.draft = { v: 2, id, dayId, week: st.week, startedAt: Date.now(), pausedMs: 0, pausedAt: null, blocks, items, entries, warmup: {}, cool: {}, warmOpen: true, coolOpen: false };
  ui.tab = 'session';
  ui.dayPick = null;
  render();
  window.scrollTo(0, 0);
}

// Drafts saved by the previous version of the app (flat item list, RIR).
function migrateDraft() {
  const d = store.draft;
  if (!d || d.v === 2) return;
  const items = {}, blocks = [];
  for (const it of d.items || []) {
    items[it.id] = { ...it, slot: it.id, rpe: it.rir ? toRpe(it.rir) : null };
    blocks.push({ title: it.isRehab ? 'Rehab' : cap(it.kind), format: 'straight', rest: null, notes: '', ids: [it.id] });
  }
  for (const e of Object.values(d.entries || {})) {
    e.sets = e.sets.map((s, k) => ({ ...s, t: 'set', n: k + 1, rpe: rpeOf(s) }));
  }
  store.draft = { ...d, v: 2, items, blocks, pausedMs: 0, pausedAt: null, cool: {}, warmOpen: true, coolOpen: false };
}

// ---------- Session: view ----------
function sessionCounts(d) {
  let done = 0, total = 0;
  for (const e of Object.values(d.entries)) for (const s of e.sets) if (isMain(s)) { total++; if (s.done) done++; }
  return { done, total };
}

function sessionView(p, d) {
  const day = p.days.find(x => x.id === d.dayId);
  const { done, total } = sessionCounts(d);
  const warm = dayWarmup(p, day).map(w => ({ k: w.phase, t: w.drill, dose: w.dose }));
  const cool = (p.stretching || []).map(w => ({ k: w.area, t: w.drill, dose: w.dose }));
  const now = nowBlock(d), loads = Object.values(d.items).filter(it => it.track === 'load').map(it => entryUnit(d.entries[it.id]));
  return `
    <div class="topbar">
      <button type="button" class="link quiet hold-link" data-act="cancel-session" data-hold="Hold Discard to throw this workout away">Discard</button>
      <button type="button" class="clock-btn ${d.pausedAt ? 'paused' : ''}" data-act="pause" aria-label="${d.pausedAt ? 'Resume' : 'Pause'} the session timer">
        <span id="clock">${fmtClock(elapsedMs(d))}</span><span class="pi">${d.pausedAt ? ICON.play : ICON.pause}</span>
      </button>
      <button type="button" class="link" data-act="finish-sheet">Finish</button>
      <div class="bar"><i id="sess-bar" style="transform:scaleX(${total ? done / total : 0})"></i></div>
    </div>
    <h1 class="big">${h(day?.name)}</h1>
    <p class="lede">${h(day?.focus)}</p>
    <div class="row"><p class="note num">Week ${d.week}, <span id="sess-count">${done} of ${total} sets</span>${d.pausedAt ? ', timer paused' : ''}</p>
      <button type="button" class="link" data-act="reorder">Reorder</button></div>
    ${loads.length ? `<div class="box unit-box"><div><b>Weights in</b><p class="note">For this whole workout</p></div>${unitSeg('w-unit', loads.every(u => u === loads[0]) ? loads[0] : '', '', 'Weights for this workout')}</div>` : ''}
    ${warm.length ? checkFold('warm', 'Warm-up', warm, d.warmup || {}, d.warmOpen !== false) : ''}
    ${d.blocks.map((b, bi) => blockView(p, d, b, bi, bi === now)).join('')}
    ${cool.length ? checkFold('cool', 'Cool-down stretches', cool, d.cool || {}, !!d.coolOpen) : ''}
    <div class="session-end"><button type="button" class="btn primary" data-act="finish-sheet">Finish session</button></div>`;
}

const dayWarmup = (p, day) => (day?.warmup?.length ? day.warmup : p.warmup) || [];

function checkFold(key, title, list, state, open) {
  const n = list.filter((_, i) => state[i]).length;
  return `<details class="fold" data-fold="${key}" ${open ? 'open' : ''}>
    <summary><span>${title} <small class="num" id="${key}-count">${n} of ${list.length} done</small></span></summary>
    <div class="fold-body">${list.map((w, i) => `<button type="button" class="check-item ${state[i] ? 'on' : ''}" aria-pressed="${!!state[i]}" data-act="check" data-list="${key}" data-i="${i}">
      <span class="box">${state[i] ? ICON.check : ''}</span><span class="txt">${h(w.t)}<small>${h(w.k)}</small></span><span class="dose num">${h(w.dose)}</span></button>`).join('')}
    </div></details>`;
}

function blockView(p, d, b, bi, now) {
  const fl = formatLabel(b.format, b.ids.length);
  return `<section class="block ${now ? 'now' : ''}" data-block="${bi}">
    <div class="block-head"><span class="tile" aria-hidden="true">${L(bi)}</span><div><h2>Block ${L(bi)}</h2>${fl ? `<p class="note num">${h(fl)}${b.rest ? `, rest ${fmtSecs(b.rest)} after each round` : ''}</p>` : ''}</div></div>
    ${b.notes ? `<p class="note">${h(cap(b.notes.replace(/^(opener|power|strength|hypertrophy|functional|accessory|finisher|rehab)\s*:\s*/i, '')))}</p>` : ''}
    ${b.ids.map(id => exerciseCard(p, d, d.items[id], fl ? 0 : b.rest || d.items[id].rest)).join('')}
  </section>`;
}

// The block in hand is printed on white: the one last worked on, else the first with sets left.
function nowBlock(d) {
  const open = b => b.ids.some(id => d.entries[id].sets.some(s => isMain(s) && !s.done));
  const i = d.blocks.findIndex(b => b.ids.includes(ui.lastEx) && open(b));
  return i >= 0 ? i : d.blocks.findIndex(open);
}

function exerciseCard(p, d, it, restSecs) {
  const e = d.entries[it.id];
  const last = lastEntry(store.sessions, it.id, d.id);
  const [, hi] = repRange(it.reps);
  const load = it.track === 'load';
  const unitLbl = it.track === 'time' ? 'Sec' : 'Reps';
  const u = entryUnit(e), tgt = pctTarget(p, it, store.sessions, u);
  const target = [
    it.rpe ? `RPE ${h(it.rpe)}` : '',
    tgt ? (tgt.w != null ? `${h(it.pct)}% (about ${fmt(tgt.w)} ${u})` : `${h(it.pct)}% of 1RM`) : '',
    it.tempo ? `tempo ${h(it.tempo)}` : '',
    restSecs ? `rest ${fmtSecs(restSecs)}` : '',
  ].filter(Boolean).join(', ');

  let hints = '';
  if (last) {
    const lp = last.entry.pain || {};
    const maxPain = Math.max(0, ...Object.values(lp).map(Number));
    const doneSets = last.entry.sets.filter(s => s.done && isMain(s));
    hints += `<p class="note num">Last time, ${fmtDate(last.session.date)}: ${doneSets.map(s => (load ? `${fmt(num(carry(s.w, entryUnit(last.entry), u)))} × ${s.r}` : `${s.r}`) + (rpeOf(s) ? ` at ${rpeOf(s)}` : '')).join(', ')}</p>`;
    if (maxPain >= 4) hints += `<p class="say">Pain was ${maxPain}/10 last time. Hold the load or shorten the range.</p>`;
    else if (load && hi && doneSets.length >= it.sets && doneSets.every(s => num(s.r) >= hi)) hints += `<p class="say">Top of the range last time: add 2.5–5% today.</p>`;
  }

  const rehab = it.isRehab ? (() => {
    const blk = p.rehab.find(r => r.id === it.rehabId);
    return `<div class="rate gap"><span>Phase ${h(it.phase.phase)}, ${h(it.phase.name)}<br><span class="muted">${h(it.phase.dose)}</span></span>
      <div class="seg fit" role="group" aria-label="Rehab phase">${blk.phases.map(ph => `<button type="button" class="chip ${ph.phase === it.phase.phase ? 'on' : ''}" data-act="rehab-phase-session" data-r="${blk.id}" data-ph="${ph.phase}">${ph.phase}</button>`).join('')}</div></div>`;
  })() : '';

  const rowsOf = want => e.sets.map((s, k) => ((s.t === 'warm') === want ? setRow(it, e, s, k, load, hi) : '')).join('');

  const painKeys = (it.pain || []).map(k => p.painKeys?.find(x => x.key === k) || { key: k, label: k });
  const pain = painKeys.length ? `<div class="pain"><p class="muted">Pain, 0 to 10</p>
    ${painKeys.map(pk => `<div class="pain-row"><span>${h(pk.label)}</span>
      <span class="sl"><input type="range" min="0" max="10" step="1" aria-label="${h(pk.label)} pain" value="${e.pain[pk.key] ?? 0}" data-bind="pain" data-ex="${h(it.id)}" data-pk="${pk.key}" style="--at:${(e.pain[pk.key] ?? 0) / 10}"><i class="bub" aria-hidden="true"></i></span>
      <span class="val" id="pv-${h(it.id)}-${pk.key}">${e.pain[pk.key] ?? 0}</span></div>`).join('')}
    <div id="ph-${h(it.id)}">${painHint(it, e.pain)}</div></div>` : '';

  return `<div class="ex-card">
    <div class="ex-head">
      <div><h3 class="ex-name">${h(it.name)}${it.priority && weekInfo(p, d.week).sets === 'plus' ? ' <span class="star" title="Priority lift">★</span>' : ''}</h3>
        ${target ? `<p class="ex-target">${cap(target)}</p>` : ''}</div>
      <span class="ex-dose num">${it.sets} × ${h(it.reps)}</span>
      ${it.isRehab ? '' : `<button type="button" class="icon-btn" data-act="swap" data-id="${h(it.id)}" aria-label="Swap ${h(it.name)}">${ICON.swap}</button>`}
    </div>
    ${it.alt ? `<p class="note">${plain(cap(it.alt))}</p>` : ''}
    ${it.swappedFrom ? `<p class="note">Swapped from ${h(it.swappedFrom)}</p>` : ''}
    ${it.technique ? `<p class="say">${h(cap(techLabel(it.technique)))}</p>` : ''}
    ${it.weekNote ? `<p class="say">${h(it.weekNote)}</p>` : ''}
    ${it.notes ? `<p class="say">${p.own ? '' : 'Coach: '}${h(it.notes)}</p>` : ''}
    ${tgt && tgt.w == null ? `<p class="note">Log a set and the app will work out ${h(it.pct)}% for you.</p>` : ''}
    ${rehab}${hints}
    ${load ? `<div class="unit-row"><span class="note">Weight in</span>${unitSeg('ex-unit', u, `data-ex="${h(it.id)}"`, `${h(it.name)} weight unit`)}</div>` : ''}
    ${load ? warmBox(it, e, u, rowsOf(true)) : ''}
    <div class="sets work">
      <div class="sets-h"><h4>Working sets</h4></div>
      <div class="set-row head ${load ? '' : 'no-load'}"><div>Set</div>${load ? `<div>${u}</div>` : ''}<div>${unitLbl}</div><div>RPE</div><div>Done</div></div>
      ${rowsOf(false)}
    </div>
    ${pain}
  </div>`;
}

// Warm-up sets sit in a box of their own, above the working sets, and never count towards the workout's total.
function warmBox(it, e, u, rows) {
  const list = e.sets.filter(s => s.t === 'warm'), id = h(it.id), left = list.some(s => !s.done);
  const add = `<button type="button" class="link" data-act="warm-add" data-ex="${id}">Add ${list.length ? 'another' : 'a warm-up set'}</button>`;
  if (!list.length) return it.isRehab ? '' : `<div class="warm-none">${add}</div>`;
  const known = subWeightHint(e, 0) !== '';
  return `<div class="sets warmup">
      <div class="sets-h"><h4>Warm-up sets</h4><span class="note num" id="wc-${id}">${warmDone(e)}</span></div>
      ${known ? '' : `<p class="note" id="wn-${id}">Type your first working weight below and these weights fill in.</p>`}
      <div class="set-row head"><div>Set</div><div>${u}</div><div>Reps</div><div>Of work</div><div>Done</div></div>
      ${rows}
      <div class="row warm-acts">${add}${left ? `<button type="button" class="link quiet" data-act="warm-cut" data-ex="${id}">Remove last</button>` : ''}</div>
    </div>`;
}
const warmDone = e => { const l = e.sets.filter(s => s.t === 'warm'); return `${l.filter(s => s.done).length} of ${l.length} done`; };

const unitSeg = (act, cur, data, label) => `<div class="seg fit" role="group" aria-label="${label}">${['lb', 'kg'].map(v => `<button type="button" class="chip ${cur === v ? 'on' : ''}" aria-pressed="${cur === v}" data-act="${act}" ${data} data-v="${v}">${v}</button>`).join('')}</div>`;

function subWeightHint(e, k) {
  const prev = e.sets[k - 1], s = e.sets[k];
  if (s.t === 'warm') {
    // A share of the first working set: what's typed there, else what the app expects.
    const main = e.sets.find(isMain), work = num(main?.w) ?? num(main?.pw);
    return work ? String(roundTo(work * s.pct / 100, entryUnit(e) === 'kg' ? 2.5 : 5)) : '';
  }
  const w = num(prev?.w) ?? num(prev?.pw);
  if (w === null) return '';
  return String(s.t === 'drop' ? roundTo(w * 0.8, 2.5) : w);
}

function setRow(it, e, s, k, load, hi) {
  const sub = !isMain(s);
  const prevMain = k > 0 && isMain(e.sets[k - 1]) ? e.sets[k - 1].w : '';
  const wPh = sub ? subWeightHint(e, k) : (s.pw !== '' ? s.pw : prevMain);
  const idx = sub ? `${s.t === 'warm' ? 'W' : s.t === 'drop' ? 'D' : s.t === 'myo' ? 'M' : 'RP'}${s.j}` : s.n;
  const ex = h(it.id);
  return `<div class="set-row ${load ? '' : 'no-load'} ${s.done ? 'done' : ''} ${sub ? 'sub' : ''}" id="row-${ex}-${k}">
    <div class="idx">${idx}</div>
    ${load ? `<input class="input" type="number" inputmode="decimal" step="any" aria-label="Set ${idx} weight" data-bind="w" data-ex="${ex}" data-k="${k}" value="${h(s.w)}" placeholder="${h(wPh)}">` : ''}
    <input class="input" type="number" inputmode="numeric" aria-label="Set ${idx} ${it.track === 'time' ? 'seconds' : 'reps'}" data-bind="r" data-ex="${ex}" data-k="${k}" value="${h(s.r)}" placeholder="${h(s.t === 'warm' ? s.pr : sub ? '' : (s.pr || hi || ''))}">
    ${s.t === 'warm' ? `<span class="pct num">${s.pct ? `${h(s.pct)}%` : ''}</span>` : `<select class="input" aria-label="Set ${idx} RPE" data-bind="rpe" data-ex="${ex}" data-k="${k}">
      <option value="">–</option>${RPE_OPTS.map(n => `<option value="${n}" ${String(s.rpe) === n ? 'selected' : ''}>${n}</option>`).join('')}
    </select>`}
    <button type="button" class="check ${s.done ? 'on' : ''}" aria-pressed="${!!s.done}" data-act="set-done" data-ex="${ex}" data-k="${k}" aria-label="Set ${idx} done">${ICON.check}</button>
  </div>`;
}

function painHint(it, painObj) {
  const max = Math.max(0, ...Object.values(painObj || {}).map(Number));
  if (max > 5) return `<p class="stop">Stop this exercise today${it.swap ? `. Suggested swap: ${h(it.swap)}` : ''}. Tap the swap button to pick a pain-free alternative, and log it for your coach.</p>`;
  if (max >= 4) return `<p>Pain 4–5: hold or cut the load 10–20%, shorten the range or slow the tempo.</p>`;
  return '';
}

function tickClock() {
  clearInterval(tickClock.t);
  const upd = () => {
    const d = store.draft, el = document.getElementById('clock');
    if (!d || !el) return clearInterval(tickClock.t);
    el.textContent = fmtClock(elapsedMs(d));
  };
  upd();
  tickClock.t = setInterval(upd, 1000);
}

function refreshCounts() {
  const d = store.draft; if (!d) return;
  const { done, total } = sessionCounts(d);
  const c = document.getElementById('sess-count'), b = document.getElementById('sess-bar');
  if (c) c.textContent = `${done} of ${total} sets`;
  if (b) b.style.transform = `scaleX(${total ? done / total : 0})`;
  const now = nowBlock(d);
  document.querySelectorAll('[data-block]').forEach(x => x.classList.toggle('now', Number(x.dataset.block) === now));
}

function paintRow(ex, k, done) {
  const row = document.getElementById(`row-${ex}-${k}`);
  if (!row) return;
  row.classList.toggle('done', done);
  row.querySelector('.check')?.classList.toggle('on', done);
  row.querySelector('.check')?.classList.toggle('pop', done);
  const d = store.draft, e = d?.entries[ex];
  const wc = document.getElementById(`wc-${ex}`); if (wc && e) wc.textContent = warmDone(e);
  const next = e?.sets[k + 1];
  const inp = next && document.querySelector(`#row-${ex}-${k + 1} input[data-bind="w"]`);
  if (inp && !isMain(next)) inp.placeholder = subWeightHint(e, k + 1);
  else if (inp && next.pw === '' && isMain(e.sets[k])) inp.placeholder = e.sets[k].w;
}

// ---------- Rest logic ----------
function defaultRest(it) {
  const st = store.state;
  return it.kind === 'compound' ? st.restCompound : it.kind === 'isolation' ? st.restIsolation : 60;
}

/** What happens after a set is completed: a rest, or straight on to the next exercise or drop. */
function restAfter(d, id, k) {
  const it = d.items[id], rows = d.entries[id].sets, row = rows[k];
  const nx = rows[k + 1];
  if (row.t === 'warm') {
    if (nx?.t === 'warm') return { secs: 45, msg: '' };
    const mates = d.blocks.find(b => b.ids.includes(id))?.ids || [], cold = mates.find(x => x !== id && d.entries[x].sets.some(s => s.t === 'warm' && !s.done));
    return cold ? { secs: 0, msg: `Next: warm up ${d.items[cold].name}` } : { secs: 90, msg: 'Warm-up done. Working sets next' };
  }
  if (nx && (nx.t === 'drop' || nx.t === 'restpause' || nx.t === 'myo') && !nx.done) {
    if (nx.t === 'restpause') return { secs: 15, msg: 'Rest-pause: 15 s, then go again' };
    if (nx.t === 'myo') return { secs: 15, msg: 'Myo-reps: 3–5 deep breaths, then 3–5 reps' };
    return { secs: 0, msg: 'Drop set: cut the weight about 20% and go' };
  }
  const bi = d.blocks.findIndex(b => b.ids.includes(id)), b = d.blocks[bi];
  if (b && b.ids.length > 1) {
    const pos = b.ids.indexOf(id);
    for (let j = pos + 1; j < b.ids.length; j++) {
      const r2 = d.entries[b.ids[j]].sets.find(s => isMain(s) && s.n === row.n);
      if (r2 && !r2.done) return { secs: 0, msg: `Next: ${d.items[b.ids[j]].name}` };
    }
  }
  return { secs: (b && b.ids.length === 1 && it.rest) || b?.rest || it.rest || defaultRest(it) };
}

function afterSetDone(d, id, k) {
  const r = restAfter(d, id, k);
  if (r.msg) toast(r.msg);
  if (r.secs > 0) startRest(r.secs);
  else stopRest();
}

// ---------- Rest timer ----------
const rest = { end: 0, total: 0, t: null, goT: null };
function startRest(secs) {
  clearTimeout(rest.goT);
  rest.total = secs;
  rest.end = Date.now() + secs * 1000;
  document.getElementById('rest-pill')?.remove();
  scheduleChime();
  clearInterval(rest.t);
  rest.t = setInterval(tickRest, 250);
  tickRest();
}
function adjustRest(delta) {
  if (!rest.end) return;
  rest.end = Math.max(Date.now() + 1000, rest.end + delta * 1000);
  rest.total = Math.max(1, rest.total + delta);
  scheduleChime();
  tickRest();
}
function stopRest() {
  rest.end = 0;
  cancelChime();
  clearInterval(rest.t); clearTimeout(rest.goT);
  document.getElementById('rest-pill')?.remove();
}
function tickRest() {
  if (!rest.end) return;
  const leftMs = rest.end - Date.now();
  if (leftMs <= 0) return restDone();
  let pill = document.getElementById('rest-pill');
  if (!pill) {
    pill = document.createElement('div');
    pill.id = 'rest-pill'; pill.className = 'rest-pill';
    pill.innerHTML = `<div class="rest-in">
      <svg class="dial" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20"/><circle id="rest-prog" cx="24" cy="24" r="20" pathLength="100" stroke-dasharray="100"/></svg>
      <div class="rt"><span>Rest</span><span id="rest-left"></span></div>
      <button type="button" class="rp-b" data-act="rest-adj" data-d="-15" aria-label="15 seconds less">−15</button>
      <button type="button" class="rp-b" data-act="rest-adj" data-d="15" aria-label="15 seconds more">+15</button>
      <button type="button" class="rp-b" data-act="rest-skip">Skip</button></div>`;
    document.body.appendChild(pill);
  }
  const left = Math.ceil(leftMs / 1000);
  document.getElementById('rest-left').textContent = fmtClock(left * 1000);
  document.getElementById('rest-prog').style.strokeDashoffset = String(100 - 100 * Math.max(0, Math.min(1, leftMs / (rest.total * 1000))));
}
function restDone() {
  clearInterval(rest.t);
  rest.end = 0;
  if (audio.nodes.length) audio.nodes = []; else chimeNow();
  navigator.vibrate?.([200, 100, 200]);
  let pill = document.getElementById('rest-pill');
  if (!pill) { pill = document.createElement('div'); pill.id = 'rest-pill'; document.body.appendChild(pill); }
  pill.className = 'rest-pill go';
  pill.innerHTML = `<button type="button" class="rp-go" data-act="rest-skip">Rest done. Go.</button>`;
  clearTimeout(rest.goT);
  rest.goT = setTimeout(() => document.getElementById('rest-pill')?.remove(), 8000);
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (rest.end) { if (audio.ctx && audio.ctx.state !== 'running') audio.ctx.resume().catch(() => {}); scheduleChime(); tickRest(); }
  if (ui.tab === 'session' && store.draft) keepAwake(true);
});

// ---------- Sheets ----------
function openSheet(html, from) {
  const title = s => s?.match(/<h2>(.*?)<\/h2>/)?.[1];
  const same = title($overlay.innerHTML) !== undefined && title($overlay.innerHTML) === title(html); // redrawn in place, so don't animate again
  $overlay.innerHTML = `<div class="sheet-backdrop${same ? ' still' : ''}" data-act="close-sheet"></div><div class="sheet${same ? ' still' : ''}" role="dialog" aria-modal="true"><button type="button" class="icon-btn close" data-act="close-sheet" aria-label="Close">${ICON.close}</button>${html}</div>`;
  growFrom($overlay.querySelector('.sheet'), from);
  if (same) return;
  sheetFrom = document.activeElement;
  $view.inert = $tabbar.inert = true;
  $overlay.querySelector('.sheet .close').focus({ preventScroll: true });
}
let sheetFrom = null;
const closeSheet = () => {
  const was = $overlay.innerHTML !== '';
  $overlay.innerHTML = ''; ui.swap = null; $view.inert = $tabbar.inert = false;
  if (was && sheetFrom?.isConnected) sheetFrom.focus({ preventScroll: true });
};
document.addEventListener('keydown', e => { if (e.key === 'Escape') $overlay.querySelector('.sheet .close')?.click(); });

function finishSheet() {
  const d = store.draft;
  const secs = Math.round(elapsedMs(d) / 1000);
  const mins = Math.max(1, Math.round(secs / 60));
  const { done } = sessionCounts(d);
  openSheet(`<h2>Finish session</h2><p class="note num">${done} sets logged in ${fmtClock(secs * 1000)}</p>
    <div class="stack gap">
      <div class="field"><span>Session effort (RPE), 1 easy to 10 max</span>
        <div class="seg ten" role="group" aria-label="Session effort">${Array.from({ length: 10 }, (_, i) => i + 1).map(n => `<button type="button" class="chip ${d.rpe === n ? 'on' : ''}" aria-pressed="${d.rpe === n}" data-act="rpe" data-v="${n}">${n}</button>`).join('')}</div></div>
      <label class="field"><span>Duration, minutes</span><input class="input num" id="fin-min" type="number" inputmode="numeric" value="${d.minutes ?? mins}" data-auto="${mins}"></label>
      <label class="field"><span>Notes for your coach</span><textarea class="input" id="fin-notes" placeholder="Anything that felt off, swaps you made…">${h(d.notes || '')}</textarea></label>
      <button type="button" class="btn primary" data-act="save-session">Save session</button>
    </div>`);
}

function importSheet() {
  openSheet(`<h2>Import program</h2><p class="note">Paste the link from your coach, or choose the program file (.json).</p>
    <div class="stack gap">
      <input class="input" id="imp-link" aria-label="Program link" placeholder="Paste program link" autocomplete="off">
      <button type="button" class="btn primary" data-act="import-link">Import from link</button>
      <label class="btn">Choose file<input type="file" accept=".json,application/json" id="imp-file" hidden></label>
      <button type="button" class="btn" data-act="load-builtin">Load sample program</button>
    </div>
    <div id="catalog"></div>`);
  loadCatalog();
}

// General programs the coach has published for everyone.
let catalogList = [];
const catalogCards = target => `<section class="sec"><h2>${target === 'catalog-tab' ? 'From your coach’s library' : 'Programs from your coach'}</h2><div class="pcs">${catalogList.map(x => {
  const on = store.program && !store.program.own && store.program.title === x.title;
  return `<button type="button" class="pc" data-act="load-catalog" data-file="${h(x.choose || x.file)}">
    <span class="pc-t">${h(x.title)}</span>${on ? '<span class="badge">Active now</span>' : ''}
    <span class="pc-s">${plain(x.subtitle)}</span>
    ${x.about ? `<span class="note">${h(x.about)}</span>` : ''}
    <span class="btn ${on ? '' : 'primary'} pc-go">${x.choose ? (on ? 'Change days per week' : 'Choose your days') : on ? 'Load the latest version' : 'Start this program'}</span></button>`;
}).join('')}</div></section>`;
async function loadCatalog(target = 'catalog') {
  const show = () => { const el = document.getElementById(target); if (el && catalogList.length) el.innerHTML = catalogCards(target); };
  show(); // the list from last time, so the page doesn't jump
  try {
    const r = await fetch('programs/index.json', { cache: 'no-store' }), list = r.ok ? await r.json() : null;
    if (!Array.isArray(list) || JSON.stringify(list) === JSON.stringify(catalogList)) return;
    catalogList = list;
  } catch { return; }
  show();
}

/** A finished workout keeps its name, even after its program is changed or removed. */
const dayNameOf = s => s.dayName || [store.program, ...Object.values(store.myPrograms)].map(p => p?.days.find(d => d.id === s.dayId)?.name).find(Boolean) || 'Workout';
function sessionDetailSheet(id) {
  const s = store.sessions.find(x => x.id === id), p = store.program;
  if (!s) return;
  openSheet(`<h2>${h(dayNameOf(s))}, week ${s.week}</h2>
    <p class="note num">${fmtDate(s.date, { weekday: 'long', month: 'short', day: 'numeric' })}, ${s.seconds ? fmtClock(s.seconds * 1000) : `${s.minutes} min`}, RPE ${s.rpe ?? '–'}</p>
    <table class="simple gap">${s.items.map(it => {
      const e = s.entries[it.id]; if (!e) return '';
      const sets = e.sets.filter(x => x.done);
      if (!sets.length) return '';
      const pain = Object.entries(e.pain || {}).filter(([, v]) => Number(v) > 0).map(([k, v]) => `${k} ${v}/10`).join(', ');
      return `<tr><td>${h(it.name)}
        ${it.swappedFrom ? `<small>Swapped from ${h(it.swappedFrom)}${it.swapReason ? `, ${h(it.swapReason.toLowerCase())}` : ''}</small>` : ''}
        ${pain ? `<span class="stop">Pain: ${h(pain)}</span>` : ''}</td>
        <td>${sets.map(x => (isMain(x) ? '' : x.t === 'warm' ? 'warm-up ' : 'then ') + (x.w !== '' && x.w !== undefined ? `${fmt(num(x.w))} ${entryUnit(e)} × ${x.r}` : x.r) + (rpeOf(x) ? ` at ${rpeOf(x)}` : '')).join('<br>')}</td></tr>`;
    }).join('')}</table>
    ${s.notes ? `<p class="say gap">${h(s.notes)}</p>` : ''}
    <button type="button" class="btn danger gap" data-act="delete-session" data-id="${s.id}" data-hold="Keep holding to delete this session">Hold to delete session</button>`);
}

// ---------- Swap ----------
function originalItem(d, slot) {
  const p = store.program, day = p.days.find(x => x.id === d.dayId), wk = weekInfo(p, d.week);
  return resolveDay(p, day, wk, { ...store.state, swaps: {} }).flatMap(b => b.items).find(i => i.slot === slot);
}

async function openSwap(id, from) {
  const lib = await loadLibrary();
  if (!lib) return toast('The exercise library needs a connection the first time.');
  const it = store.draft.items[id];
  const orig = lib.byId[it.slot] || lib.byId[it.id];
  ui.swap = { id, q: '', muscle: (lib.byId[it.id] || orig)?.muscle || '', reason: '', keep: true };
  swapSheet(from);
}

function swapSheet(from) {
  const s = ui.swap, d = store.draft, it = d.items[s.id];
  const ex = LIB.byId[it.id];
  openSheet(`<h2>Swap exercise</h2>
    <p class="note">${h(it.name)}, ${ex ? `${h(ex.muscle.toLowerCase())}, ` : ''}${it.sets} × ${h(it.reps)}</p>
    ${it.swap ? `<p class="say gap">${store.program.own ? 'Your suggestion' : "Coach's suggestion"}: ${h(it.swap)}</p>` : ''}
    ${it.swappedFrom ? `<button type="button" class="btn gap" data-act="swap-restore">Back to ${h(it.swappedFrom)}</button>` : ''}
    <input class="input gap" id="swap-q" aria-label="Search exercises" placeholder="Search exercises" autocomplete="off" value="${h(s.q)}">
    <div class="scroller" id="swap-muscles">${['', ...LIB.muscles].map(m => `<button type="button" class="chip ${s.muscle === m ? 'on' : ''}" data-act="swap-muscle" data-v="${h(m)}">${m ? h(m) : 'All'}</button>`).join('')}</div>
    <p class="note gap">Why are you swapping?</p>
    <div class="opts" id="swap-reasons">${REASONS.map(r => `<button type="button" class="chip ${s.reason === r ? 'on' : ''}" data-act="swap-reason" data-v="${h(r)}">${h(r)}</button>`).join('')}</div>
    <label class="toggle-row"><span>Use this swap in future sessions too</span><input type="checkbox" class="sw" id="swap-keep" ${s.keep ? 'checked' : ''}></label>
    <div id="swap-list">${swapList()}</div>
    <label class="field gap"><span>Not in the list?</span><input class="input" id="swap-custom" placeholder="Exercise name" autocomplete="off"></label>
    <button type="button" class="btn gap" data-act="swap-custom">Use this name</button>`, from);
  document.querySelector('#swap-muscles .chip.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
}

function swapList() {
  const s = ui.swap, d = store.draft, it = d.items[s.id];
  const ref = LIB.byId[it.id] || LIB.byId[it.slot];
  const used = new Set(Object.keys(d.items));
  const q = s.q.trim().toLowerCase();
  const refTypes = new Set(ref?.type || []);
  let list = LIB.exercises.filter(e => !used.has(e.id) && e.id !== it.slot);
  if (s.muscle) list = list.filter(e => e.muscle === s.muscle);
  if (q) list = list.filter(e => `${e.name} ${e.muscle} ${e.equip}`.toLowerCase().includes(q));
  const score = e => (cautionsFor(e).length ? 4 : 0) + (e.type.some(t => refTypes.has(t)) ? 0 : 2) + (e.kind === (ref?.kind || it.kind) ? 0 : 1);
  list.sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name));
  if (!list.length) return '<div class="empty">No matches. Try All, or add your own below.</div>';
  return `<div>${list.slice(0, 80).map(e => libRow(e, 'swap-pick')).join('')}</div>`;
}

function libRow(e, act) {
  return `<button type="button" class="item" data-act="${act}" data-ex="${h(e.id)}"><span>${h(e.name)}<br><span class="note">${h(e.equip)}, ${h(e.type.map(typeLabel).join(', ').toLowerCase())}</span></span></button>`;
}

function replaceDraftItem(d, oldId, ni) {
  for (const b of d.blocks) b.ids = b.ids.map(x => (x === oldId ? ni.id : x));
  delete d.items[oldId]; delete d.entries[oldId];
  d.items[ni.id] = ni; d.entries[ni.id] = newEntry(ni, d.id);
}

function doSwap(ex, restoring = false) {
  const s = ui.swap, d = store.draft, old = d.items[s.id];
  if (d.entries[s.id].sets.some(x => x.done) && !confirm(`You've logged sets of ${old.name}. Swapping removes them. Continue?`)) return;
  const wk = weekInfo(store.program, d.week);
  let ni;
  if (restoring) ni = originalItem(d, old.slot) || old;
  else {
    const kind = ex.kind || old.kind;
    ni = { ...old, id: ex.id, name: ex.name, alt: '', notes: ex.cue || '', swap: '', kind, track: ex.track || old.track,
      rpe: rpeFor({ kind }, wk), swappedFrom: old.swappedFrom || old.name, swapReason: s.reason || '' };
  }
  replaceDraftItem(d, s.id, ni);
  store.draft = d;
  const key = slotKey(d.dayId, old.slot);
  if (s.keep) {
    const swaps = { ...(store.state.swaps || {}) };
    if (restoring) delete swaps[key];
    else swaps[key] = { id: ni.id, name: ni.name, kind: ni.kind, track: ni.track, reason: s.reason || '', date: today() };
    store.patchState({ swaps });
  }
  closeSheet();
  keepScroll(render);
  toast(restoring ? `Back to ${ni.name}` : `Swapped to ${ni.name}${s.keep ? ' (saved)' : ' (today only)'}`);
}

// ---------- Reorder ----------
function reorderSheet() {
  const d = store.draft;
  const arrows = (act, a, i, n) => `<button type="button" class="icon-btn" data-act="${act}" ${a} data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move up">${ICON.up}</button>
    <button type="button" class="icon-btn" data-act="${act}" ${a} data-d="1" ${i === n - 1 ? 'disabled' : ''} aria-label="Move down">${ICON.down}</button>`;
  openSheet(`<h2>Reorder</h2><p class="note">Move an exercise or a whole superset, or change the order inside one.</p>
    <div class="gap">${d.blocks.map((b, bi) => {
      const fl = formatLabel(b.format, b.ids.length);
      return `<div class="ro-block">
        <div class="ro-row"><span class="ltr">${L(bi)}</span><div class="ro-t">${b.ids.length === 1 ? h(d.items[b.ids[0]].name) : `<span class="note">${h(fl || 'Together')}</span>`}</div>
          ${arrows('ro-block', `data-b="${bi}"`, bi, d.blocks.length)}</div>
        ${b.ids.length > 1 ? b.ids.map((id, ii) => `<div class="ro-row sub"><div class="ro-t">${h(d.items[id].name)}</div>${arrows('ro-item', `data-b="${bi}" data-i="${ii}"`, ii, b.ids.length)}</div>`).join('') : ''}
      </div>`;
    }).join('')}</div>
    <button type="button" class="btn primary gap" data-act="close-sheet">Done</button>`);
}
const move = (arr, i, dlt) => { const j = i + dlt; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; };

// ---------- Program ----------
function programView(p) {
  const st = store.state;
  const w = ui.programWeek || st.week;
  const wk = weekInfo(p, w);
  const setsTxt = { two: '2 sets per exercise', base: 'Standard sets', half: 'Half sets (deload)', plus: '+1 set on ★ priority lifts' }[wk.sets] || '';
  const drills = (list, key) => `<table class="simple">${(list || []).map(x => `<tr><td>${h(x.drill)}<small>${h(x[key])}</small></td><td>${h(x.dose)}</td></tr>`).join('')}</table>`;
  return `
    <h1>${h(p.title)}</h1>
    <p class="lede">${plain(p.subtitle)}</p>
    <section class="box wkbox"><div class="weeks" role="group" aria-label="Week">
      ${p.weeks.map(x => `<button type="button" class="chip ${x.week === w ? 'on' : ''} ${x.week === st.week ? 'cur' : ''} ${x.week < st.week ? 'past' : ''}" aria-label="Week ${x.week}${x.week === st.week ? ', current' : ''}" aria-pressed="${x.week === w}" data-act="prog-week" data-w="${x.week}"><i class="${x.deload || x.sets === 'half' ? 'easy' : ''}" style="height:${Math.round(effort(x) * 72)}px"></i><span>${x.week}</span></button>`).join('')}
    </div>
    <p class="note key">Taller bars are harder weeks. Striped bars are deloads.</p>
    <div class="wkinfo">
      <div class="row"><h2>Week ${w}, ${h(wk.block)}</h2>${w === st.week ? '<span class="badge">Current</span>' : `<button type="button" class="link" data-act="set-week" data-w="${w}">Make current</button>`}</div>
      <p class="note">${setsTxt}, RPE ${h(rpeFor({ kind: 'compound' }, wk) ?? '–')} on main lifts, ${h(rpeFor({ kind: 'isolation' }, wk) ?? '–')} on accessories</p>
      ${wk.note ? `<p class="say">${h(wk.note)}</p>` : ''}
    </div></section>
    <div class="folds">${p.days.map((day, di) => `<details class="fold"><summary><span class="tile">${di + 1}</span><span>${h(day.name)}<small>${h(day.focus)}</small></span></summary>
      <div class="fold-body">${dayWarmup(p, day).length ? `<h3>Warm-up</h3>${drills(dayWarmup(p, day), 'phase')}<h3 class="gap after-warm">Exercises</h3>` : ''}
        ${ledger(resolveDay(p, day, wk, st), wk, day.id)}</div></details>`).join('')}</div>

    ${p.rehab?.length ? `<section class="sec"><h2>Rehab</h2>${p.rehab.map(r => {
      const cur = st.rehabPhase[r.id] || 1;
      return `<details class="fold"><summary><span>${plain(r.title)}<small>Phase ${cur}</small></span></summary><div class="fold-body">
        <div class="opts">${r.phases.map(ph => `<button type="button" class="chip ${ph.phase === cur ? 'on' : ''}" data-act="rehab-phase" data-r="${r.id}" data-ph="${ph.phase}">${ph.phase} ${h(ph.name)}</button>`).join('')}</div>
        <table class="simple">${r.phases.map(ph => `<tr><td>${h(ph.exercise)}<small>${h(ph.notes || '')}</small></td><td>${h(ph.dose)}<small>Weeks ${h(ph.weeks)}</small></td></tr>`).join('')}</table>
        <p class="say">${h(r.gate)}</p></div></details>`;
    }).join('')}</section>` : ''}

    ${p.stretching?.length ? `<section class="sec"><h2>After training</h2>
      <details class="fold"><summary>Cool-down stretches</summary><div class="fold-body">${drills(p.stretching, 'area')}</div></details></section>` : ''}

    ${p.guide?.length ? `<section class="sec"><h2>Guidelines</h2>
      ${p.guide.map(g => `<details class="fold"><summary>${h(g.title)}</summary><div class="fold-body rows small">${g.items.map(x => `<p>${h(x)}</p>`).join('')}</div></details>`).join('')}</section>` : ''}
  `;
}

// ---------- Progress ----------
function progressView(p) {
  const units = p.units || 'lb';
  const bw = bodyweightSeries();
  const avg = rollingAvg(bw);
  const cur = avgBetween(bw, 7, 0), prev = avgBetween(bw, 14, 7);
  const rate = cur !== null && prev !== null ? cur - prev : null;
  const fg = foodGoal(), start = fg ? (fg.goal && Math.round(fg.start * 10) / 10) : p.goals?.startWeight, goal = fg ? fg.goal && Math.round(fg.goal * 10) / 10 : p.goals?.targetWeight;
  const part = start && goal && cur !== null ? Math.max(0, Math.min(1, (start - cur) / (start - goal))) : 0;
  const sessions = store.sessions;
  const cutoff = Date.now() - 90 * 864e5;
  const bwRecent = bw.filter(x => parseDate(x.date).getTime() >= cutoff);
  const avgRecent = avg.filter(x => parseDate(x.date).getTime() >= cutoff);

  const mainDone = e => (e?.sets || []).filter(x => x.done && isMain(x));
  const exMap = new Map();
  for (const s of sessions) for (const it of s.items) {
    if (it.track === 'load' && mainDone(s.entries[it.id]).some(x => num(x.w))) exMap.set(it.id, it.name);
  }
  const exIds = [...exMap.keys()];
  const exSel = ui.progressEx && exMap.has(ui.progressEx) ? ui.progressEx : exIds[0];
  const exU = exSel ? unitFor(exSel) : units;
  const exPts = exSel ? sessions.filter(s => mainDone(s.entries[exSel]).length).map(s => {
    const sets = mainDone(s.entries[exSel]);
    return {
      date: s.date, y: convert(Math.max(...sets.map(x => e1rm(num(x.w), num(x.r)))), entryUnit(s.entries[exSel]), exU), u: entryUnit(s.entries[exSel]),
      best: sets.slice().sort((a, b) => e1rm(num(b.w), num(b.r)) - e1rm(num(a.w), num(a.r)))[0],
    };
  }) : [];

  const painPts = key => sessions.map(s => ({ date: s.date, y: Math.max(0, ...Object.values(s.entries).map(e => Number(e.pain?.[key] ?? 0))) }));
  const hasPain = sessions.some(s => Object.values(s.entries).some(e => Object.keys(e.pain || {}).length));
  const waist = store.waist; const waistDates = Object.keys(waist).sort();
  const durLabel = s => (s.seconds ? fmtClock(s.seconds * 1000) : `${s.minutes} min`);

  return `
    <h1>Progress</h1>
    <p class="lede">${h(p.goals?.summary || '')}</p>

    <section class="sec"><h2>Bodyweight</h2><div class="sec-body">
      <dl class="figs lead">
        <div><dt>7-day average, ${h(units)}</dt><dd>${fmt(cur)}</dd></div>
        <div><dt>${h(units)} per week</dt><dd>${rate === null ? '–' : (rate > 0 ? '+' : '') + fmt(rate)}</dd></div>
        ${goal ? `<div><dt>To goal</dt><dd>${cur !== null ? fmt(start && goal > start ? Math.max(0, goal - cur) : Math.max(0, cur - goal)) : '–'}</dd></div>` : ''}
      </dl>
      ${start && goal ? `<div class="goal-bar"><i style="transform:scaleX(${part})"></i></div><div class="row note num"><span>${start}</span><span>${goal} ${h(units)}</span></div>` : ''}
      ${bwRecent.length >= 2 ? lineChart([
        { points: bwRecent.map(x => ({ x: parseDate(x.date).getTime(), y: x.y })), cls: 'none', dots: true },
        { points: avgRecent.map(x => ({ x: parseDate(x.date).getTime(), y: x.y })), cls: 'line' },
      ], { goal: goal ?? null, height: 170, label: 'Bodyweight over the last 90 days' }) + `<div class="legend"><span><i class="dot"></i>Check-ins</span><span><i></i>Average</span>${goal ? '<span><i class="goal"></i>Goal</span>' : ''}</div>` : ''}
      <p class="note gap">${h(fg ? fg.note : weightGuidance(rate))}</p>
    </div></section>

    <section class="sec"><h2>Strength</h2><div class="sec-body">
      ${exIds.length ? `<select class="input" aria-label="Exercise" data-act-change="progress-ex">${exIds.map(id => `<option value="${h(id)}" ${id === exSel ? 'selected' : ''}>${h(exMap.get(id))}</option>`).join('')}</select>
        ${exPts.length >= 2 ? lineChart([{ points: exPts.map(x => ({ x: parseDate(x.date).getTime(), y: x.y })), cls: 'line', dots: true, strong: true }], { height: 150, label: 'Estimated one-rep max' }) : ''}
        <table class="simple gap">${exPts.slice(-5).reverse().map(x => `<tr><td>${fmtDate(x.date)}<small>Best set ${fmt(num(x.best.w))} ${x.u} × ${x.best.r}${rpeOf(x.best) ? ` at RPE ${rpeOf(x.best)}` : ''}</small></td><td>${fmt(x.y, 0)} ${exU} e1RM</td></tr>`).join('')}</table>
        <p class="note gap">e1RM is the estimated one-rep max from your best set (Epley). Drop sets are left out.</p>`
      : '<p class="note">Finish a session to start tracking strength.</p>'}
    </div></section>

    ${hasPain ? `<section class="sec"><h2>Pain trend</h2><div class="sec-body">
      ${lineChart((p.painKeys || []).map((pk, i) => ({ points: painPts(pk.key).map(x => ({ x: parseDate(x.date).getTime(), y: x.y })), cls: i ? 'line alt' : 'line', dots: true, strong: !i })), { height: 130, yMin: 0, yMax: 10, label: 'Highest pain per session' })}
      <div class="legend">${(p.painKeys || []).map((pk, i) => `<span><i class="${i ? 'alt' : ''}"></i>${h(pk.label)}</span>`).join('')}</div>
      <p class="note gap">Highest pain per session (0–10). Aim to stay at 3 or below.</p></div></section>` : ''}

    <section class="sec"><h2>Waist</h2><div class="sec-body">
      <div class="row"><input class="input num" type="number" inputmode="decimal" step="0.1" id="waist-in" aria-label="Waist at navel, inches" placeholder="Waist at navel, inches">
      <button type="button" class="btn small" data-act="save-waist">Log waist</button></div>
      ${waistDates.length ? `<table class="simple gap">${waistDates.slice(-5).reverse().map(d => `<tr><td>${fmtDate(d)}</td><td>${fmt(waist[d])} in</td></tr>`).join('')}</table>` : '<p class="note gap">Measure weekly, same day, same time.</p>'}
    </div></section>

    <section class="sec"><h2>Sessions</h2>
    ${sessions.length ? sessions.slice().reverse().slice(0, 30).map(s => `
      <button type="button" class="item" data-act="session-detail" data-id="${s.id}">
        <span>${h(dayNameOf(s))}, week ${s.week}<br><span class="note">${fmtDate(s.date, { weekday: 'short', month: 'short', day: 'numeric' })}</span></span>
        <span class="end">${durLabel(s)}<br>RPE ${s.rpe ?? '–'}</span></button>`).join('')
      : '<p class="empty">No sessions yet.</p>'}</section>
  `;
}

// ---------- More ----------
function moreView(p) {
  const st = store.state;
  const onOff = (k, v, label) => `<div class="row"><span id="sw-${k}">${label}</span><button type="button" class="sw" role="switch" aria-checked="${!!v}" aria-labelledby="sw-${k}" data-act="toggle-set" data-k="${k}" data-v="${v ? 0 : 1}"></button></div>`;
  const swaps = Object.entries(st.swaps || {});
  const noDay = st.checkinDay === null || st.checkinDay === undefined;
  return `
    <h1>Settings</h1>
    <p class="lede">Everything you log is stored on this phone only.</p>
    <button type="button" class="btn primary gap" data-act="export">Send my log to coach</button>
    <p class="note gap">The file holds your workouts, notes, bodyweight, waist, check-ins, pain ratings, food plan, food diary and any programs you built. It goes only to the person you pick, so check who that is.</p>

    <section class="sec"><h2>Program</h2><div class="rows">
      <div class="row"><div>${h(p.title)}<p class="note">${plain(p.subtitle)}${p.coach ? `, coach ${h(p.coach)}` : ''}</p></div><button type="button" class="link" data-act="tab" data-tab="programs">Manage</button></div>
      <div class="row"><span>Current week<br><span class="note num">${st.week} of ${p.weeks.length}</span></span>
        <div class="seg fit wide"><button type="button" class="chip" data-act="week-step" data-d="-1" aria-label="Previous week">−</button><button type="button" class="chip" data-act="week-step" data-d="1" aria-label="Next week">+</button></div></div>
      ${swaps.map(([k, s]) => `<div class="row"><div>${h(s.name)}<p class="note">Your swap on ${h(p.days.find(d => d.id === k.split('/')[0])?.name || '')}${s.reason ? `, ${h(s.reason.toLowerCase())}` : ''}</p></div>
          <button type="button" class="link" data-act="unswap" data-key="${h(k)}">Restore</button></div>`).join('')}
    </div></section>

    <section class="sec"><h2>Weekly check-in</h2><div class="rows">
      <div class="row"><span>Check-in day</span><button type="button" class="link" data-act="ci-day-sheet">${noDay ? 'Choose' : DAYS[st.checkinDay]}</button></div>
      <div class="row"><p class="note">You can check in on any day. Your coach sees it in the log you send.</p><button type="button" class="link" data-act="ci-now">Check in now</button></div>
    </div></section>

    <section class="sec"><h2>Units</h2><div class="rows">
      <div class="row"><span>Exercise weights<br><span class="note">For every exercise. You can also switch one at a time in a workout.</span></span>${unitSeg('w-unit', store.state.wUnit || (p.units === 'kg' ? 'kg' : 'lb'), '', 'Exercise weights')}</div>
    </div></section>

    <section class="sec"><h2>Rest timer</h2><div class="rows">
      ${[['restCompound', 'Main lifts', [90, 120, 150, 180]], ['restIsolation', 'Accessories', [45, 60, 75, 90]]].map(([k, l, opts]) =>
        `<div class="field"><span>${l}, when the program doesn't set a rest</span><div class="seg" role="group" aria-label="${l} rest">${opts.map(o => `<button type="button" class="chip ${st[k] === o ? 'on' : ''}" aria-pressed="${st[k] === o}" data-act="rest-set" data-k="${k}" data-v="${o}">${fmtSecs(o)}</button>`).join('')}</div></div>`).join('')}
      ${onOff('restSound', st.restSound, 'Sound when rest ends')}
      ${onOff('keepAwake', st.keepAwake, 'Keep screen on in workouts')}
      <div class="row"><p class="note">The alert plays while The S Method is open on screen. iPhone pauses web apps in the background, so keep the screen on. If the ring switch is on silent, the sound may be muted.</p><button type="button" class="link" data-act="test-sound">Test sound</button></div>
    </div></section>

    <section class="sec"><h2>Your data</h2><div class="stack sec-body">
      <label class="btn">Restore from backup<input type="file" accept=".json,application/json" id="restore-file" hidden></label>
      <button type="button" class="btn danger" data-act="reset" data-ms="1600" data-hold="Keep holding to erase everything">Hold to erase everything</button>
      <p class="note">Erases the program and every log on this phone. This can't be undone. Anyone who can unlock this phone can open The S Method, so keep a passcode on it.</p>
    </div></section>

    <section class="sec"><h2>Privacy and terms</h2><div class="row legal">${LEGAL}</div><p class="note sec-body">Shahdforoush Fitness, Toronto, Ontario. Questions: thesmethodcoach@gmail.com</p></section>

    <section class="sec"><h2>Install</h2><p class="note sec-body">In Safari, open the Share menu and choose Add to Home Screen. The S Method then opens full-screen and works offline. Keep it installed so iOS doesn't clear your data.</p></section>
  `;
}

// ---------- Actions ----------
/** A program that comes in several versions (3, 4 or 5 days a week): the client picks one before it loads. */
let picking = null;
function pickSheet() {
  const { raw, i } = picking, o = raw.options[i];
  openSheet(`<h2>${h(raw.title)}</h2><p class="note">${h(raw.note || '')}</p>
    <div class="stack gap">
      <div class="field"><span>How many days a week can you train?</span>
        <div class="seg" role="group" aria-label="Days a week">${raw.options.map((x, k) => `<button type="button" class="chip ${k === i ? 'on' : ''}" aria-pressed="${k === i}" data-act="pick-days" data-i="${k}">${h(x.days)} days</button>`).join('')}</div></div>
      <div class="box" aria-live="polite"><b>${h(o.split)}</b><p class="note">${h(o.note)}</p></div>
      <button type="button" class="btn primary" data-act="pick-start">Start with ${h(o.days)} days</button>
      <p class="note">You can switch to another version later from Programs. Your log is kept.</p>
    </div>`);
}
function startPick(raw, source) {
  const options = raw.options.filter(o => o && /^[a-z0-9-]+\.json$/i.test(o.file));
  if (!options.length) throw new Error('Program not found');
  const now = options.findIndex(o => store.program?.subtitle?.startsWith(`${o.days} days`) && store.program.title === raw.title);
  picking = { raw: { ...raw, options }, source, i: Math.max(0, now) };
  pickSheet();
}

const nameOf = (p, other) => (p.title === other.title && p.subtitle ? `${p.title}, ${p.subtitle.split(' · ')[0]}` : p.title);
async function loadProgram(raw, source) {
  if (Array.isArray(raw?.options)) { startPick(raw, source); return false; }
  const p = validateProgram(raw);
  const cur = store.program;
  if (cur && cur.id !== p.id && store.draft) { toast('Finish or cancel your workout first'); return false; }
  if (cur && cur.id !== p.id && !confirm(`Switch from “${nameOf(cur, p)}” to “${nameOf(p, cur)}”? Your logs and progress in each program are kept.`)) return false;
  if (cur && cur.id !== p.id) switchState(cur.id, p.id);
  else if (!cur) store.patchState({ week: 1, rehabPhase: {}, swaps: {} });
  store.program = p;
  store.saveMyProgram(p);
  closeSheet();
  ui.tab = 'today';
  toast(`${p.title} loaded${source ? ` from ${source}` : ''}`);
  render();
  if (store.state.consent) askCheckinDay();
  return true;
}

// The coach's general programs update themselves. Week, swaps and logs stay; a workout in progress is never changed.
let checkedAt = 0;
async function refreshPrograms() {
  const mine = Object.values(store.myPrograms).filter(p => !p.own);
  if (!mine.length || Date.now() - checkedAt < 5 * 60e3) return;
  checkedAt = Date.now();
  try {
    const get = async f => { const r = await fetch(`programs/${f}`, { cache: 'no-store' }); return r.ok ? r.json() : null; };
    const list = await get('versions.json'); if (!list) return;
    for (const { id } of mine) {
      const v = Object.hasOwn(list, id) ? list[id] : null;
      if (!v?.rev || store.revs[id] === v.rev || !/^[a-z0-9-]+\.json$/i.test(v.file)) continue;
      const raw = await get(v.file); if (raw?.rev !== v.rev) continue; // an old copy, still being served after an update
      const p = validateProgram(raw), old = store.myPrograms[id], active = store.program?.id === id;
      if (p.id !== id || !old || old.own || (active && store.draft)) continue;
      const changed = JSON.stringify(p) !== JSON.stringify(active ? store.program : old);
      store.saveMyProgram(p, v.rev);
      if (!active || !changed) continue;
      store.program = p;
      if (store.state.week > p.weeks.length) store.patchState({ week: p.weeks.length });
      toast(`${p.title} has been updated by your coach`);
      if (ui.tab !== 'session' && !building() && !$overlay.innerHTML.trim() && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName)) keepScroll(render);
    }
  } catch { /* offline: the saved copy is fine */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshPrograms(); });

// Each program keeps its own week, rehab phases and swaps.
function switchState(fromId, toId) {
  const st = store.state, by = { ...(st.byProgram || {}) };
  by[fromId] = { week: st.week, rehabPhase: st.rehabPhase, swaps: st.swaps };
  store.patchState({ byProgram: by, ...(by[toId] || { week: 1, rehabPhase: {}, swaps: {} }) });
}

// ---------- Programs ----------
function programsView(p) {
  const st = store.state;
  const others = Object.values(store.myPrograms).filter(x => x.id !== p.id && !x.own);
  return `
    <h1>Programs</h1>
    <p class="lede">Programs from your coach, and ones you build yourself. Switch any time: each keeps its own week and swaps, and your log is kept.</p>
    <section class="box hero">
      <span class="badge">Active now</span><h2 class="big">${h(p.title)}</h2><p class="lede">${plain(p.subtitle)}</p>
      <div class="row"><p class="note num">Week ${st.week} of ${p.weeks.length}</p>${p.own ? `<button type="button" class="link" data-act="bd-open" data-id="${h(p.id)}">Edit</button>` : ''}<button type="button" class="btn primary small" data-act="tab" data-tab="program">View plan</button></div></section>
    ${others.length ? `<section class="sec"><h2>On this phone</h2><div class="rows">${others.map(x => {
      const wk = st.byProgram?.[x.id]?.week;
      return `<div class="row"><div>${h(x.title)}<p class="note">${plain(x.subtitle)}</p>${wk ? `<p class="note num">Paused at week ${wk}</p>` : ''}
        <button type="button" class="link quiet" data-act="remove-prog" data-id="${h(x.id)}">Remove</button></div>
        <button type="button" class="btn small" data-act="switch-prog" data-id="${h(x.id)}">Switch</button></div>`;
    }).join('')}</div></section>` : ''}
    <div id="catalog-tab"></div>
    ${ownSection()}
    <section class="sec"><h2>Add a program</h2><div class="sec-body"><button type="button" class="btn" data-act="import-sheet">Paste a link from your coach</button></div></section>
    ${cloudSection()}`;
}

const exportData = () => shareFile(new File([JSON.stringify(store.exportAll(), null, 2)], `the-s-method-log-${today()}.json`, { type: 'application/json' }));
/** Opens the phone's share menu, or downloads the file where there isn't one. False if the client backed out. */
async function shareFile(file) {
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  toast(`Downloaded ${file.name}`);
  return true;
}

function saveSession() {
  const d = store.draft, p = store.program;
  const autoSecs = Math.round(elapsedMs(d) / 1000);
  const minEl = document.getElementById('fin-min');
  const minutes = num(minEl?.value) ?? Math.max(1, Math.round(autoSecs / 60));
  const seconds = minEl && minEl.value === minEl.dataset.auto ? autoSecs : minutes * 60;
  const notes = document.getElementById('fin-notes')?.value || '';
  const entries = {};
  for (const [id, e] of Object.entries(d.entries)) {
    const sets = e.sets.filter(s => s.done).map(({ t, n, j, w, r, rpe, done }) => ({ t, n, j, w, r, rpe, done }));
    if (sets.length || Object.keys(e.pain).length) entries[id] = { u: entryUnit(e), sets, pain: e.pain };
  }
  if (!Object.keys(entries).length && !confirm('No sets were logged. Save anyway?')) return;
  const items = d.blocks.flatMap((b, bi) => b.ids.map((id, ii) => {
    const it = d.items[id];
    return { id, name: it.name, track: it.track, kind: it.kind, label: b.ids.length > 1 ? `${L(bi)}${ii + 1}` : L(bi), block: b.title, swappedFrom: it.swappedFrom, swapReason: it.swapReason };
  }));
  store.addSession({ id: d.id, date: isoDate(new Date(d.startedAt)), dayId: d.dayId, dayName: p.days.find(x => x.id === d.dayId)?.name || '', week: d.week, minutes, seconds, rpe: d.rpe ?? null, notes, items, entries });
  store.draft = null;
  stopRest();
  closeSheet();
  const st = store.state;
  if (d.week === st.week && daysDoneInWeek(store.sessions, st.week).size >= p.days.length && st.week < p.weeks.length) {
    store.patchState({ week: st.week + 1 });
    toast(`Week ${st.week} complete. On to week ${st.week + 1}.`);
  } else toast('Session saved');
  ui.tab = 'today';
  render();
  window.scrollTo(0, 0);
}

function updateDraft(fn) { const d = store.draft; if (!d) return; fn(d); store.draft = d; }

// ---------- Swipe sideways to change tab ----------
// The page follows the finger. Controls that use sideways movement themselves are left alone.
const NO_SWIPE = 'input,select,textarea,video,.seg,.scroller,.weeks,[data-hold]';
let swipe = null;
const tabStep = d => { const l = [...$tabbar.querySelectorAll('.tab')]; return l[l.findIndex(x => x.classList.contains('on')) + d]; };
const slide = (from, ms) => { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) $view.animate([{ transform: `translateX(${from}px)`, opacity: Math.abs(from) > 60 ? 0.3 : 1 }, { transform: 'none', opacity: 1 }], { duration: ms, easing: 'cubic-bezier(.2, .8, .3, 1)' }); };
$view.addEventListener('touchstart', e => {
  if (swipe) { $view.style.transform = ''; swipe = null; }
  const t = e.touches[0];
  if (e.touches.length > 1 || $tabbar.classList.contains('hidden') || $view.inert || e.target.closest(NO_SWIPE)) return;
  if (t.clientX < 24 || t.clientX > innerWidth - 24) return; // the phone's own back gesture
  swipe = { x: t.clientX, y: t.clientY, at: e.timeStamp, dx: 0, on: false };
}, { passive: true });
$view.addEventListener('touchmove', e => {
  if (!swipe) return;
  const t = e.touches[0], dx = t.clientX - swipe.x, dy = t.clientY - swipe.y;
  if (!swipe.on) {
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
    if (e.touches.length > 1 || Math.abs(dx) < Math.abs(dy) * 1.4) { swipe = null; return; }
    swipe.on = true;
  }
  if (e.cancelable) e.preventDefault();
  swipe.dx = dx;
  $view.style.transform = `translateX(${tabStep(dx < 0 ? 1 : -1) ? dx : dx * 0.2}px)`;
}, { passive: false });
const endSwipe = e => {
  const s = swipe; swipe = null; if (!s?.on) return;
  $view.style.transform = '';
  const next = e.type === 'touchend' && tabStep(s.dx < 0 ? 1 : -1), fast = Math.abs(s.dx) / Math.max(1, e.timeStamp - s.at) > 0.45;
  if (next && (Math.abs(s.dx) > innerWidth * 0.28 || (fast && Math.abs(s.dx) > 40))) { document.activeElement?.blur?.(); next.click(); slide(s.dx < 0 ? innerWidth * 0.6 : -innerWidth * 0.6, 260); }
  else slide(tabStep(s.dx < 0 ? 1 : -1) ? s.dx : s.dx * 0.2, 200);
};
$view.addEventListener('touchend', endSwipe);
$view.addEventListener('touchcancel', endSwipe);

document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const a = el.dataset.act;
  const p = store.program;
  if (/^(nu|fd)-/.test(a) && foodClick(a, el)) return;
  if (a.startsWith('bd-') && builderClick(a, el, e)) return;
  switch (a) {
    case 'tab': resetFood(); ui.tab = el.dataset.tab; ui.programWeek = null; render(); window.scrollTo(0, 0); break;
    case 'pick-day': ui.dayPick = el.dataset.day; render(); break;
    case 'start': if (!store.draft) startSession(el.dataset.day); break;
    case 'resume': ui.tab = 'session'; render(); window.scrollTo(0, 0); break;
    case 'cancel-session':
      if (e.detail === 'held' || confirm('Discard this session? Logged sets will be lost.')) { store.draft = null; stopRest(); ui.tab = 'today'; render(); }
      break;
    case 'pause': {
      updateDraft(d => {
        if (d.pausedAt) { d.pausedMs = (d.pausedMs || 0) + (Date.now() - d.pausedAt); d.pausedAt = null; }
        else d.pausedAt = Date.now();
      });
      keepScroll(render);
      toast(store.draft.pausedAt ? 'Session timer paused' : 'Session timer running');
      break;
    }
    case 'check': {
      const { list, i } = el.dataset;
      let on = false;
      updateDraft(d => { const key = list === 'warm' ? 'warmup' : 'cool'; d[key] = d[key] || {}; d[key][i] = !d[key][i]; on = d[key][i]; });
      el.classList.toggle('on', on);
      el.setAttribute('aria-pressed', !!on);
      el.querySelector('.box').innerHTML = on ? ICON.check : '';
      const d = store.draft, st = list === 'warm' ? d.warmup : d.cool;
      const total = (list === 'warm' ? dayWarmup(p, p.days.find(x => x.id === d.dayId)) : p.stretching).length;
      document.getElementById(`${list}-count`).textContent = `${Object.values(st).filter(Boolean).length} of ${total} done`;
      break;
    }
    case 'set-done': {
      const ex = el.dataset.ex, k = Number(el.dataset.k);
      if (ui.autoDone && ui.autoDone.key === `${ex}:${k}` && Date.now() - ui.autoDone.t < 800) break;
      let nowDone = false;
      ui.lastEx = ex;
      updateDraft(d => {
        const e = d.entries[ex], s = e.sets[k], it = d.items[ex];
        s.done = !s.done; nowDone = s.done;
        if (s.done) {
          if (s.w === '' && it.track === 'load') s.w = isMain(s) ? (s.pw !== '' ? s.pw : (k > 0 && isMain(e.sets[k - 1]) ? e.sets[k - 1].w : '')) : subWeightHint(e, k);
          if (s.r === '' && isMain(s)) s.r = s.pr !== '' ? s.pr : String(repRange(it.reps)[1] ?? '');
          if (s.r === '' && s.t === 'warm') s.r = s.pr;
        }
      });
      keepScroll(render);
      if (nowDone) document.querySelector(`#row-${CSS.escape(ex)}-${k} .check`)?.classList.add('pop');
      if (nowDone) afterSetDone(store.draft, ex, k);
      break;
    }
    case 'warm-add': case 'warm-cut': {
      const ex = el.dataset.ex, adding = el.dataset.act === 'warm-add';
      updateDraft(d => {
        const s = d.entries[ex].sets, warm = s.filter(x => x.t === 'warm'), n = warm.length;
        if (adding && n < 6) s.splice(n, 0, warmRow([{ pct: 50, reps: 8 }, { pct: 70, reps: 5 }, { pct: 85, reps: 2 }][n] || { pct: 90, reps: 1 }, n));
        if (!adding && n && !warm[n - 1].done) s.splice(n - 1, 1);
      });
      keepScroll(render);
      break;
    }
    case 'rest-adj': adjustRest(Number(el.dataset.d)); break;
    case 'rest-skip': stopRest(); break;
    case 'swap': openSwap(el.dataset.id, el.getBoundingClientRect()); break;
    case 'swap-reason': {
      ui.swap.reason = ui.swap.reason === el.dataset.v ? '' : el.dataset.v;
      document.querySelectorAll('#swap-reasons .chip').forEach(c => c.classList.toggle('on', c.dataset.v === ui.swap.reason));
      break;
    }
    case 'swap-muscle': {
      ui.swap.muscle = el.dataset.v;
      document.querySelectorAll('#swap-muscles .chip').forEach(c => c.classList.toggle('on', c.dataset.v === ui.swap.muscle));
      document.getElementById('swap-list').innerHTML = swapList();
      break;
    }
    case 'swap-pick': doSwap(LIB.byId[el.dataset.ex]); break;
    case 'swap-restore': doSwap(null, true); break;
    case 'swap-custom': {
      const name = document.getElementById('swap-custom').value.trim();
      if (!name) { toast('Type the exercise name first'); break; }
      const old = store.draft.items[ui.swap.id];
      const id = 'custom-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (store.draft.items[id]) { toast('That exercise is already in this session'); break; }
      doSwap({ id, name, kind: old.kind, track: old.track });
      break;
    }
    case 'unswap': {
      const swaps = { ...(store.state.swaps || {}) };
      delete swaps[el.dataset.key];
      store.patchState({ swaps });
      toast('Restored the original exercise');
      keepScroll(render);
      break;
    }
    case 'reorder': reorderSheet(); break;
    case 'ro-block': updateDraft(d => move(d.blocks, Number(el.dataset.b), Number(el.dataset.d))); render(); reorderSheet(); break;
    case 'ro-item': updateDraft(d => move(d.blocks[Number(el.dataset.b)].ids, Number(el.dataset.i), Number(el.dataset.d))); render(); reorderSheet(); break;
    case 'rehab-phase-session': {
      const { r, ph } = el.dataset;
      store.patchState({ rehabPhase: { ...store.state.rehabPhase, [r]: Number(ph) } });
      updateDraft(d => {
        const oldId = Object.keys(d.items).find(id => d.items[id].rehabId === r);
        if (!oldId) return;
        const ni = resolveItem(p, { rehab: r }, weekInfo(p, d.week), store.state);
        if (ni.id !== oldId) replaceDraftItem(d, oldId, ni);
      });
      keepScroll(render);
      break;
    }
    case 'finish-sheet': finishSheet(); break;
    case 'rpe': updateDraft(d => {
      d.rpe = Number(el.dataset.v);
      d.minutes = num(document.getElementById('fin-min')?.value); d.notes = document.getElementById('fin-notes')?.value;
    }); finishSheet(); break;
    case 'save-session': saveSession(); break;
    case 'close-sheet': closeSheet(); if (ui.tab === 'session' || building()) keepScroll(render); break;
    case 'rate': {
      const c = store.checkins[today()] || {};
      const bw = document.getElementById('ci-bw')?.value;
      store.setCheckin(today(), { [el.dataset.k]: Number(el.dataset.v), ...(bw !== undefined ? { bw: num(bw) } : {}), saved: !!c.saved });
      keepScroll(render); break;
    }
    case 'save-checkin': {
      const bw = num(document.getElementById('ci-bw')?.value);
      store.setCheckin(today(), { bw, saved: true });
      ui.editCheckin = false; ui.forceCheckin = false; keepScroll(render); if (!reviewCheckin()) toast('Check-in saved'); break;
    }
    case 'edit-checkin': ui.editCheckin = true; keepScroll(render); break;
    case 'ci-day': {
      const v = Number(el.dataset.v);
      store.patchState({ checkinDay: v, startedOn: store.state.startedOn || today() });
      closeSheet(); toast(`Weekly check-in: ${DAYS[v]}`); keepScroll(render); break;
    }
    case 'ci-day-sheet': checkinDaySheet(store.state.checkinDay === null || store.state.checkinDay === undefined); break;
    case 'ci-now':
      ui.forceCheckin = true; ui.tab = 'today'; render();
      document.getElementById('checkin')?.scrollIntoView({ block: 'start' }); break;
    case 'switch-prog': { const np = store.myPrograms[el.dataset.id]; if (np) await loadProgram(np, ''); break; }
    case 'remove-prog': {
      const x = store.myPrograms[el.dataset.id];
      if (x && confirm(`Remove “${x.title}” from this phone? Your logged sessions stay in your history.`)) {
        store.removeMyProgram(x.id);
        const by = { ...(store.state.byProgram || {}) }; delete by[x.id]; store.patchState({ byProgram: by });
        keepScroll(render);
      }
      break;
    }
    case 'prog-week': ui.programWeek = Number(el.dataset.w); keepScroll(render); break;
    case 'ex-unit': { const d = store.draft, id = el.dataset.ex, v = el.dataset.v; if (!d?.entries[id]) break; store.patchState({ exUnits: { ...store.state.exUnits, [id]: v } }); setEntryUnit(d, id, v); store.draft = d; keepScroll(render); break; }
    case 'w-unit': { const d = store.draft, v = el.dataset.v; store.patchState({ wUnit: v, exUnits: {} }); if (d) { Object.keys(d.entries).forEach(id => setEntryUnit(d, id, v)); store.draft = d; } keepScroll(render); break; }
    case 'set-week': store.patchState({ week: Number(el.dataset.w) }); toast(`Week ${el.dataset.w} is now current`); keepScroll(render); break;
    case 'week-step': {
      const w = Math.min(p.weeks.length, Math.max(1, store.state.week + Number(el.dataset.d)));
      store.patchState({ week: w }); keepScroll(render); break;
    }
    case 'rehab-phase': store.patchState({ rehabPhase: { ...store.state.rehabPhase, [el.dataset.r]: Number(el.dataset.ph) } }); keepScroll(render); break;
    case 'rest-set': store.patchState({ [el.dataset.k]: Number(el.dataset.v) }); keepScroll(render); break;
    case 'toggle-set': store.patchState({ [el.dataset.k]: el.dataset.v === '1' }); keepScroll(render); break;
    case 'test-sound': { const was = store.state.restSound; if (!was) store.patchState({ restSound: true }); chimeNow(); if (!was) store.patchState({ restSound: false }); break; }
    case 'save-waist': {
      const v = num(document.getElementById('waist-in')?.value);
      if (v === null) return toast('Enter a waist measurement');
      store.setWaist(today(), v); toast('Waist logged'); keepScroll(render); break;
    }
    case 'session-detail': sessionDetailSheet(el.dataset.id); break;
    case 'delete-session':
      if (e.detail === 'held' || confirm('Delete this session permanently?')) { store.deleteSession(el.dataset.id); closeSheet(); render(); }
      break;
    case 'import-sheet': importSheet(); break;
    case 'import-link': {
      const v = document.getElementById('imp-link').value.replace(/\s+/g, '');
      if (!v) { toast('Paste the program link first'); break; }
      try {
        const short = v.match(/[?&]p=([a-z0-9-]+)/i);
        if (short && !/#program=|%23program/i.test(v)) {
          const res = await fetch(`programs/${short[1]}.json`, { cache: 'no-store' });
          if (!res.ok) throw new Error('Program not found');
          await loadProgram(await res.json(), 'link');
        } else {
          const code = v.split(/#program=|%23program%3D/i).pop();
          await loadProgram(await decodeProgram(code), 'link');
        }
      } catch (err) { toast(err.message || 'That link could not be read'); }
      break;
    }
    case 'load-catalog': {
      const f = el.dataset.file;
      if (!/^[a-z0-9-]+\.json$/i.test(f)) break;
      try { await loadProgram(await (await fetch(`programs/${f}`, { cache: 'no-store' })).json(), 'library'); } catch { toast('Could not load that program'); }
      break;
    }
    case 'pick-days': if (picking) { picking.i = Number(el.dataset.i) || 0; pickSheet(); } break;
    case 'pick-start': {
      if (!picking) break;
      try { await loadProgram(await (await fetch(`programs/${picking.raw.options[picking.i].file}`, { cache: 'no-store' })).json(), picking.source); } catch { toast('Could not load that program. Check your connection and try again.'); }
      break;
    }
    case 'load-builtin':
      try { await loadProgram(await (await fetch(BUILT_IN, { cache: 'no-store' })).json()); } catch (err) { toast('Could not load the sample program'); }
      break;
    case 'agree': store.patchState({ consent: { version: 1, date: today() } }); render(); window.scrollTo(0, 0); askCheckinDay(); break;
    case 'export': exportData(); break;
    case 'reset':
      if (e.detail === 'held' || confirm('Erase the program and every log on this phone? This cannot be undone.')) { store.resetAll(); stopRest(); ui.tab = 'today'; render(); }
      break;
  }
});

document.addEventListener('holdhint', e => toast(e.detail));

document.addEventListener('input', e => {
  const el = e.target;
  if (foodInput(el) || builderInput(el)) return;
  if (el.id === 'swap-q' && ui.swap) { ui.swap.q = el.value; document.getElementById('swap-list').innerHTML = swapList(); return; }
  const bind = el.dataset.bind;
  if (!bind) return;
  const { ex, k, pk } = el.dataset;
  updateDraft(d => {
    if (bind === 'pain') d.entries[ex].pain[pk] = Number(el.value);
    else d.entries[ex].sets[k][bind] = el.value;
  });
  if (bind === 'w') { // warm-up weights follow the first working set as it is typed
    const e = store.draft.entries[ex];
    if (isMain(e.sets[k])) e.sets.forEach((s, i) => { const x = s.t === 'warm' && document.querySelector(`#row-${CSS.escape(ex)}-${i} input[data-bind="w"]`); if (x) x.placeholder = subWeightHint(e, i); });
    const note = document.getElementById(`wn-${ex}`); if (note) note.hidden = subWeightHint(e, 0) !== '';
  }
  if (bind === 'pain') {
    document.getElementById(`pv-${ex}-${pk}`).textContent = el.value;
    const d = store.draft;
    document.getElementById(`ph-${ex}`).innerHTML = painHint(d.items[ex], d.entries[ex].pain);
  }
});

document.addEventListener('change', async e => {
  const el = e.target;
  if (foodChange(el) || builderChange(el)) return;
  const bind = el.dataset.bind;
  // A set counts as done once its weight and reps (or just reps/time) are filled in.
  if ((bind === 'w' || bind === 'r') && store.draft) {
    const ex = el.dataset.ex, k = Number(el.dataset.k);
    const d = store.draft, it = d.items[ex], s = d.entries[ex]?.sets[k];
    if (!it || !s) return;
    s[bind] = el.value;
    const complete = it.track === 'load' ? s.w !== '' && s.r !== '' : s.r !== '';
    if (complete && !s.done) {
      s.done = true;
      store.draft = d;
      ui.lastEx = ex;
      ui.autoDone = { key: `${ex}:${k}`, t: Date.now() };
      paintRow(ex, k, true);
      refreshCounts();
      afterSetDone(d, ex, k);
    }
    return;
  }
  if (el.id === 'swap-keep' && ui.swap) { ui.swap.keep = el.checked; return; }
  if (el.dataset.actChange === 'progress-ex') { ui.progressEx = el.value; keepScroll(render); return; }
  if (el.id === 'imp-file' || el.id === 'restore-file' || el.id === 'bd-open') {
    const f = el.files?.[0]; if (!f) return;
    if (f.size > 20e6) { toast('That file is too large to be a backup from this app'); return; }
    try {
      const data = JSON.parse(await f.text());
      if (el.id === 'bd-open' || data?.kind === 'programs') { const n = takeIn(data); closeSheet(); toast(n ? `${n} program${n > 1 ? 's' : ''} opened` : 'Nothing new in that copy'); render(); }
      else if (el.id === 'imp-file') await loadProgram(data, 'file');
      else { store.importAll(data); if (Array.isArray(data.programs)) takeIn(data, false); toast('Backup restored'); render(); }
    } catch (err) { toast(err instanceof SyntaxError ? 'That file isn’t a copy from this app' : err.message || 'That file could not be read'); }
    el.value = '';
  }
});

// Remember whether the warm-up / cool-down panels are open ('toggle' doesn't bubble, so listen in capture).
document.addEventListener('toggle', e => {
  const key = e.target?.dataset?.fold;
  if (!key || !store.draft) return;
  updateDraft(d => { d[key === 'warm' ? 'warmOpen' : 'coolOpen'] = e.target.open; });
}, true);

function keepScroll(fn) { const y = window.scrollY; fn(); window.scrollTo(0, y); }

initBuilder({ h, toast, openSheet, closeSheet, ICON, uid, effort, addMine, loadLibrary, shareFile, library: () => LIB, redraw: () => keepScroll(render), use: p => loadProgram(p, ''), done: () => { ui.tab = 'programs'; render(); window.scrollTo(0, 0); } });
initFood({ h, toast, openSheet, closeSheet, ICON, redraw: () => keepScroll(render) });

// ---------- Boot ----------
async function loadFromHash() {
  const m = location.hash.match(/#program=(.+)$/);
  if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  try { await loadProgram(await decodeProgram(m[1]), 'link'); } catch (err) { toast(err.message || 'That program link could not be read'); }
}
window.addEventListener('hashchange', loadFromHash);

// Short links: ?p=<name> loads programs/<name>.json hosted alongside the app.
async function loadFromQuery() {
  const name = new URLSearchParams(location.search).get('p');
  if (!name) return;
  history.replaceState(null, '', location.pathname + location.hash);
  if (!/^[a-z0-9-]+$/i.test(name)) return toast('That program link is not valid');
  try {
    const res = await fetch(`programs/${name}.json`, { cache: 'no-store' });
    if (!res.ok) throw new Error('Program not found');
    await loadProgram(await res.json(), 'link');
  } catch (err) { toast(err.message || 'That program could not be loaded'); }
}

// A client who already has the program keeps their history, but picks up the coach's new structure.

async function boot() {
  migrateDraft();
  if (store.program && !store.myPrograms[store.program.id]) store.saveMyProgram(store.program);
  if (store.draft) ui.tab = 'session';
  // Show the app first: a slow link or program download must never hold up a phone that already has a program.
  if (store.program) { render(); window.appStarted?.(); }
  await loadFromQuery();
  await loadFromHash();
  if (store.draft) ui.tab = 'session';
  render();
  window.appStarted?.();
  loadLibrary();
  keepUpdated();
  refreshPrograms();
  setTimeout(warmBank, 800);
}

/** The app opens from its saved copy, and a new version downloads behind it. Switch over only when nothing would be interrupted. */
function keepUpdated() {
  const sw = navigator.serviceWorker; if (!sw || location.protocol === 'file:') return;
  let had = !!sw.controller, ready = false, touched = false;
  const swap = () => { if (ready && ui.tab !== 'session' && !store.draft && !building() && !$overlay.innerHTML.trim() && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName)) { ready = false; location.reload(); } };
  document.addEventListener('pointerdown', () => { touched = true; }, { once: true });
  sw.addEventListener('controllerchange', () => { if (!had) { had = true; return; } ready = true; if (!touched) swap(); });
  sw.register('sw.js').then(reg => document.addEventListener('visibilitychange', () => { if (!document.hidden) { swap(); reg.update().catch(() => {}); } })).catch(() => {});
}
boot();
