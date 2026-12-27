// Interface motion shared by the client app and the coach site (coach-portal/motion.js is a copy).
// Everything here is progressive: without it, the controls still work, they just don't move.
const q = (s, el = document) => el.querySelector(s);
const replay = (el, cls, ms) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); };

// ---------- One highlight glides between options ----------
// Handlers re-render the page, so remember where the highlight was and slide the new one in from there.
const GROUPS = '.seg,.days,.opts,.scroller,.chips,.tabs';
const groupKey = g => { const b = q('[data-act]', g); return b ? [b.dataset.act, b.dataset.k || b.dataset.r || ''].join('|') : null; };
const spot = (g, on) => { const a = g.getBoundingClientRect(), b = on.getBoundingClientRect(); return { x: b.left - a.left + g.scrollLeft, y: b.top - a.top, w: b.width, h: b.height }; };
document.addEventListener('click', e => {
  const g = e.target.closest?.('[data-act]')?.closest(GROUPS); if (!g) return;
  const key = groupKey(g), on = q(':scope > .on', g), from = on && spot(g, on), scroll = g.scrollLeft;
  requestAnimationFrame(() => {
    const ng = [...document.querySelectorAll(GROUPS)].find(x => groupKey(x) === key); if (!ng) return;
    if (ng !== g) ng.scrollLeft = scroll;
    const now = q(':scope > .on', ng); if (!now || !from) return;
    const to = spot(ng, now); if (Math.abs(to.x - from.x) < 2 && Math.abs(to.y - from.y) < 2) return;
    const set = (k, v) => now.style.setProperty(k, v + 'px'), bl = now.clientLeft, bt = now.clientTop;
    set('--x0', from.x - to.x - bl); set('--y0', from.y - to.y - bt); set('--w0', from.w); set('--h0', from.h);
    set('--x1', -bl); set('--y1', -bt); set('--w1', to.w); set('--h1', to.h);
    replay(now, 'gl', 300);
  });
}, true);

// ---------- Switches: the knob stretches as it travels ----------
const switchKey = s => [s.id, s.dataset.p, s.dataset.k].join('|');
const flip = e => {
  const s = e.target.closest?.('.sw'); if (!s || (e.type === 'click' && s.tagName === 'INPUT')) return;
  const key = switchKey(s);
  requestAnimationFrame(() => { const n = [...document.querySelectorAll('.sw')].find(x => switchKey(x) === key); if (n) replay(n, 'go', 420); });
};
document.addEventListener('change', flip, true);
document.addEventListener('click', flip, true);

// ---------- Hold to confirm ----------
// A completed hold sends the button's own click with detail 'held'. A plain tap only shows the hint.
// Clicks from assistive technology (no pointer, no key) pass through, and the page asks for confirmation instead.
let hold = null, justHeld = false;
const hint = el => el.dispatchEvent(new CustomEvent('holdhint', { bubbles: true, detail: el.dataset.hold }));
function startHold(el) {
  stopHold(); justHeld = false;
  const ms = Number(el.dataset.ms) || 900;
  el.style.setProperty('--hold', ms + 'ms'); el.classList.add('holding');
  hold = { el, t: setTimeout(() => { stopHold(); justHeld = true; try { navigator.vibrate?.(30); } catch {} el.dispatchEvent(new CustomEvent('click', { bubbles: true, detail: 'held' })); }, ms) };
}
function stopHold() { if (!hold) return false; clearTimeout(hold.t); hold.el.classList.remove('holding'); hold = null; return true; }
document.addEventListener('pointerdown', e => { const el = e.target.closest?.('[data-hold]'); if (el && e.button === 0) startHold(el); });
document.addEventListener('pointermove', e => {
  if (!hold || hold.key) return;
  const r = hold.el.getBoundingClientRect();
  if (e.clientX < r.left - 12 || e.clientX > r.right + 12 || e.clientY < r.top - 12 || e.clientY > r.bottom + 12) stopHold();
});
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => stopHold()));
window.addEventListener('blur', () => stopHold());
document.addEventListener('contextmenu', e => { if (e.target.closest?.('[data-hold]')) e.preventDefault(); });
document.addEventListener('keydown', e => {
  const el = e.target.closest?.('[data-hold]'); if (!el || (e.key !== 'Enter' && e.key !== ' ')) return;
  e.preventDefault(); if (!e.repeat) { startHold(el); hold.key = true; }
});
document.addEventListener('keyup', e => { const el = e.target.closest?.('[data-hold]'); if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (stopHold()) hint(el); } });
document.addEventListener('click', e => {
  const el = e.target.closest?.('[data-hold]');
  if (!el || e.detail === 'held' || !e.isTrusted || e.detail === 0) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (!justHeld) hint(el);
  justHeld = false;
}, true);

// ---------- Panels grow out of the button that opened them ----------
export function growFrom(panel, rect) {
  if (!panel || !rect) return;
  panel.style.transformOrigin = `${rect.left + rect.width / 2 - panel.offsetLeft}px ${rect.top + rect.height / 2 - panel.offsetTop}px`;
  panel.classList.add('grow');
}

// ---------- Slider bubble leans with speed, then settles ----------
let tilt = null;
function swing() {
  const s = tilt; if (!s) return;
  s.v = (s.v + (s.goal - s.a) * 0.18) * 0.72; s.a += s.v; s.goal *= 0.86;
  s.b.style.setProperty('--tilt', s.a.toFixed(1) + 'deg');
  if (Math.abs(s.a) > 0.2 || Math.abs(s.v) > 0.2 || Math.abs(s.goal) > 0.2) s.raf = requestAnimationFrame(swing);
  else { s.raf = 0; s.b.style.setProperty('--tilt', '0deg'); }
}
document.addEventListener('input', e => {
  const i = e.target; if (i.type !== 'range') return;
  const b = i.parentElement.querySelector('.bub'); if (!b) return;
  const f = (i.value - i.min) / (i.max - i.min), now = performance.now(), x = f * (i.clientWidth - 28);
  if (tilt?.b !== b) { cancelAnimationFrame(tilt?.raf); tilt = { b, a: 0, v: 0, goal: 0, raf: 0, x, t: now - 100 }; }
  const speed = (x - tilt.x) / Math.max(16, now - tilt.t); tilt.x = x; tilt.t = now;
  b.textContent = i.value; b.style.setProperty('--at', f); b.classList.add('show');
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { tilt.goal = Math.max(-32, Math.min(32, -speed * 45)); if (!tilt.raf) tilt.raf = requestAnimationFrame(swing); }
  clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('show'), 900);
});
