// Reads product barcodes (EAN-13, UPC-A, EAN-8, UPC-E) from camera frames. Written for this app: no libraries, nothing leaves the phone.
const A = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map(s => [...s].map(Number));
const G = A.map(a => a.slice().reverse());
const FIRST = ['AAAAAA', 'AABABB', 'AABBAB', 'AABBBA', 'ABAABB', 'ABBAAB', 'ABBBAA', 'ABABAB', 'ABABBA', 'ABBABA'];
const UPCE = ['BBBAAA', 'BBABAA', 'BBAABA', 'BBAAAB', 'BABBAA', 'BAABBA', 'BAAABB', 'BABABA', 'BABAAB', 'BAABAB'];

export function checksumOk(code) {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const d = [...code].map(Number), last = d.pop();
  return (10 - (d.reverse().reduce((a, x, i) => a + x * (i % 2 ? 1 : 3), 0) % 10)) % 10 === last;
}
function expandE(sys, d, check) {
  const [a, b, c, e, f, g] = d;
  const body = g <= 2 ? `${a}${b}${g}0000${c}${e}${f}` : g === 3 ? `${a}${b}${c}00000${e}${f}` : g === 4 ? `${a}${b}${c}${e}00000${f}` : `${a}${b}${c}${e}${f}0000${g}`;
  return `${sys}${body}${check}`;
}
/** Four bar widths to a digit. Returns [digit, set] or null when no pattern fits clearly. */
function digit(r, i, sets) {
  const sum = r[i] + r[i + 1] + r[i + 2] + r[i + 3];
  let best = 9, second = 9, out = null;
  for (const [name, table] of sets) for (let n = 0; n < 10; n++) {
    let e = 0; for (let k = 0; k < 4; k++) e += Math.abs((r[i + k] * 7) / sum - table[n][k]);
    if (e < best) { second = best; best = e; out = [n, name]; } else if (e < second) second = e;
  }
  return best < 1.5 && second - best > 0.25 ? out : null;
}
const guard = (r, i, n, m) => { for (let k = 0; k < n; k++) if (Math.abs(r[i + k] / m - 1) > 0.75) return false; return true; };
const AB = [['A', A], ['B', G]], C = [['C', A]];
function at(r, i) {
  const span = n => { let s = 0; for (let k = 0; k < n; k++) s += r[i + k]; return s; };
  const read = (from, n, sets) => { const o = []; for (let k = 0; k < n; k++) { const d = digit(r, from + k * 4, sets); if (!d) return null; o.push(d); } return o; };
  const quiet = (n, m) => r[i - 1] > 4 * m && (r[i + n] === undefined || r[i + n] > 4 * m);
  if (i + 59 <= r.length) {
    const m = span(59) / 95;
    if (quiet(59, m) && guard(r, i, 3, m) && guard(r, i + 27, 5, m) && guard(r, i + 56, 3, m)) {
      const l = read(i + 3, 6, AB), q = l && read(i + 32, 6, C), first = l ? FIRST.indexOf(l.map(x => x[1]).join('')) : -1;
      if (q && first >= 0) { const code = first + [...l, ...q].map(x => x[0]).join(''); if (checksumOk(code)) return code; }
    }
  }
  if (i + 43 <= r.length) {
    const m = span(43) / 67;
    if (quiet(43, m) && guard(r, i, 3, m) && guard(r, i + 19, 5, m) && guard(r, i + 40, 3, m)) {
      const l = read(i + 3, 4, [['A', A]]), q = l && read(i + 24, 4, C);
      if (q) { const code = [...l, ...q].map(x => x[0]).join(''); if (checksumOk(code)) return code; }
    }
  }
  if (i + 33 <= r.length) {
    const m = span(33) / 51;
    if (quiet(33, m) && guard(r, i, 3, m) && guard(r, i + 27, 6, m)) {
      const d = read(i + 3, 6, AB);
      if (d) { const p = d.map(x => x[1]).join(''), z = UPCE.indexOf(p), o = UPCE.indexOf(p.replace(/./g, x => (x === 'A' ? 'B' : 'A')));
        const code = z >= 0 ? expandE(0, d.map(x => x[0]), z) : o >= 0 ? expandE(1, d.map(x => x[0]), o) : ''; if (checksumOk(code)) return code; }
    }
  }
  return null;
}
/** Brightness along one line to widths of alternating light and dark runs, with edges placed between pixels. */
function runs(v) {
  const n = v.length, w = Math.max(12, Math.round(n / 24)), edges = [0];
  let dark = false, prev = null;
  const lo = new Float32Array(n), hi = new Float32Array(n), step = Math.max(1, w >> 2);
  for (let i = 0; i < n; i += step) {
    let a = 1e9, b = -1e9; for (let k = Math.max(0, i - w); k < Math.min(n, i + w); k++) { if (v[k] < a) a = v[k]; if (v[k] > b) b = v[k]; }
    for (let k = i; k < Math.min(n, i + step); k++) { lo[k] = a; hi[k] = b; }
  }
  for (let i = 0; i < n; i++) {
    const t = (lo[i] + hi[i]) / 2, x = hi[i] - lo[i] < 24 ? 1 : v[i] - t, now = x < 0;
    if (now !== dark) { const f = prev !== null && prev !== x ? prev / (prev - x) : 0.5; edges.push(i - 1 + Math.max(0, Math.min(1, f))); dark = now; }
    prev = x;
  }
  edges.push(n);
  const r = []; for (let i = 1; i < edges.length; i++) r.push(edges[i] - edges[i - 1]);
  return r; // r[0] is light, odd indexes are dark
}
function line(v) {
  for (const d of [0, 3, 5]) { // as it is, then sharpened for an out-of-focus camera
    const s = d ? v.map((x, i) => x * 3 - (v[Math.max(0, i - d)] + v[Math.min(v.length - 1, i + d)])) : v;
    for (const x of [s, s.slice().reverse()]) { const r = runs(x); for (let i = 1; i < r.length - 32; i += 2) { const c = at(r, i); if (c) return c; } }
  }
  return null;
}
/** Look for a barcode in an RGBA image. Two scan lines must agree. */
export function decode({ data, width: W, height: H }) {
  const seen = {}, grey = (x, y) => { const i = (y * W + x) * 4; return data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11; };
  for (const across of [true, false]) {
    const n = across ? W : H, m = across ? H : W;
    for (let s = 0; s < 25; s++) {
      const off = Math.round(m * (0.5 + (s % 2 ? 1 : -1) * Math.ceil(s / 2) * 0.035));
      if (off < 1 || off >= m - 1) continue;
      const v = new Float32Array(n);
      for (let i = 0; i < n; i++) v[i] = across ? (grey(i, off - 1) + grey(i, off) + grey(i, off + 1)) / 3 : (grey(off - 1, i) + grey(off, i) + grey(off + 1, i)) / 3;
      const c = line(v); if (c && (seen[c] = (seen[c] || 0) + 1) >= 2) return c;
    }
  }
  return null;
}
