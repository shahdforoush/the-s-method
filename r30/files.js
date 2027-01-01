// Excel and PDF files, written here on the phone. Nothing is sent anywhere to make them.
import { warmText as rampText } from './warmups.js';
import { resolveDay, formatLabel, techLabel, rpeFor, blockLetter as L } from './store.js';

const enc = new TextEncoder();
const STATE = { rehabPhase: {}, swaps: {} };
const secs = s => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s} s`);
const usualWeek = p => p.weeks.find(w => !w.deload && (w.sets || 'base') === 'base') || p.weeks[0];
const warmOf = (p, d) => (d.warmup?.length ? d.warmup : p.warmup) || [];
const setRule = { base: 'Usual sets', two: 'Max 2 sets', half: 'Half sets', plus: '+1 on priority lifts' };
const warmText = it => (it.warmup?.length ? `Warm-up sets ${rampText(it.warmup)}` : '');

// ---------- zip (stored, no compression) ----------
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = b => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const le = (n, size) => Array.from({ length: size }, (_, i) => (n >>> (8 * i)) & 255);
function zip(files) {
  const out = [], dir = []; let at = 0;
  for (const [name, text] of files) {
    const n = enc.encode(name), b = enc.encode(text), head = [...le(20, 2), ...le(0x0800, 2), 0, 0, 0, 0, ...le(0x5a21, 2), ...le(crc(b), 4), ...le(b.length, 4), ...le(b.length, 4), ...le(n.length, 2), 0, 0];
    out.push(Uint8Array.from([0x50, 0x4b, 3, 4, ...head]), n, b);
    dir.push(Uint8Array.from([0x50, 0x4b, 1, 2, ...le(20, 2), ...head, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...le(at, 4)]), n);
    at += 30 + n.length + b.length;
  }
  const size = dir.reduce((a, d) => a + d.length, 0), n = files.length;
  return new Blob([...out, ...dir, Uint8Array.from([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...le(n, 2), ...le(n, 2), ...le(size, 4), ...le(at, 4), 0, 0])]);
}

// ---------- Excel ----------
const xml = s => String(s ?? '').replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const col = i => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26));
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
// Cell looks, by number: 0 plain, 1 title, 2 column head, 3 day bar, 4 text, 5 centred, 6 to fill in, 7 quiet
const STYLES = `${HEAD}<styleSheet xmlns="${NS}"><fonts count="5"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="18"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="12"/><name val="Arial"/></font><font><sz val="10"/><color rgb="FF5F6468"/><name val="Arial"/></font></fonts>
<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF000000"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FF83FD80"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF3FFF2"/></patternFill></fill></fills>
<borders count="2"><border/><border><left style="thin"><color rgb="FFD5DADE"/></left><right style="thin"><color rgb="FFD5DADE"/></right><top style="thin"><color rgb="FFD5DADE"/></top><bottom style="thin"><color rgb="FFD5DADE"/></bottom></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8">${[[0, 0, 0, ''], [1, 0, 0, ''], [2, 2, 1, 'horizontal="center" vertical="center" wrapText="1"'], [3, 3, 0, 'vertical="center"'], [0, 0, 1, 'vertical="top" wrapText="1"'], [0, 0, 1, 'horizontal="center" vertical="top" wrapText="1"'], [0, 4, 1, 'horizontal="center" vertical="top"'], [4, 0, 0, 'vertical="top"']].map(([f, fi, b, al]) => `<xf numFmtId="0" fontId="${f}" fillId="${fi}" borderId="${b}" xfId="0" applyFont="1" applyFill="1" applyBorder="1"${al ? ` applyAlignment="1"><alignment ${al}/></xf>` : '/>'}`).join('')}</cellXfs></styleSheet>`;
// A row is a list of [value, look] cells, or { h: height, cells }.
function sheetXml({ widths, rows }) {
  const body = rows.map((r, i) => {
    const cells = r.cells || r, n = i + 1;
    return `<row r="${n}"${r.h ? ` ht="${r.h}" customHeight="1"` : ''}>${cells.map((c, j) => { if (!c) return ''; const [v, s = 0] = c, ref = `r="${col(j)}${n}" s="${s}"`; return v === '' || v == null ? `<c ${ref}/>` : typeof v === 'number' ? `<c ${ref}><v>${v}</v></c>` : `<c ${ref} t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`; }).join('')}</row>`;
  }).join('');
  return `${HEAD}<worksheet xmlns="${NS}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${body}</sheetData><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
}
const fill = (cells, n, s) => [...cells, ...Array.from({ length: Math.max(0, n - cells.length) }, () => ['', s])];
// Excel does not grow a row to fit text on its own in every app, so estimate its height.
const tall = (...pairs) => 15 * Math.max(1, ...pairs.map(([t, w]) => String(t ?? '').split('\n').reduce((a, l) => a + Math.max(1, Math.ceil(l.length / (w * 0.95))), 0))) + 3;

export function programXlsx(p) {
  const units = p.units || 'lb', sheets = [];
  const over = [[[p.title, 1]], [[p.subtitle || '', 7]], [], fill([['Weeks', 3]], 6, 3), ['Week', 'Phase', 'Sets', 'RPE main lifts', 'RPE accessories', 'Notes'].map(t => [t, 2])];
  for (const w of p.weeks) over.push({ h: tall([w.note, 60]), cells: [[w.week, 5], [w.block || '', 4], [`${(setRule[w.sets || 'base'] || setRule.base)}${w.deload ? ' (deload)' : ''}`, 4], [rpeFor({ kind: 'compound' }, w) || '', 5], [rpeFor({ kind: 'isolation' }, w) || '', 5], [w.note || '', 4]] });
  const list = (title, rows, key) => { if (!rows?.length) return; over.push([], fill([[title, 3]], 6, 3)); for (const r of rows) over.push([[r.dose || '', 5], [r[key] || '', 4], [r.drill || '', 4]]); };
  list('General warm-up', p.warmup, 'phase'); list('Cool-down stretches', p.stretching, 'area');
  for (const r of p.rehab || []) if (r.phases?.length) { over.push([], fill([[r.title || 'Rehab drills', 3]], 6, 3)); for (const f of r.phases) over.push([[`Phase ${f.phase}`, 5], [f.name || '', 4], [f.exercise || '', 4], [f.sets || '', 5], [f.reps || '', 5], [f.notes || '', 4]]); if (r.gate) over.push([[r.gate, 7]]); }
  for (const g of p.guide || []) if (g.items?.length) { over.push([], fill([[g.title || 'Guidelines', 3]], 6, 3)); for (const t of g.items) over.push([[t, 0]]); }
  sheets.push({ name: 'Program', widths: [10, 18, 34, 16, 16, 60], rows: over });

  const heads = ['', 'Exercise', 'Sets', 'Reps', 'RPE', '% of 1RM', 'Rest', 'Tempo', 'Notes', `Weight (${units})`, 'Reps done', 'RPE felt'], widths = [6, 32, 7, 11, 9, 10, 9, 10, 46, 14, 14, 10];
  for (const w of p.weeks) {
    const rows = [[[`Week ${w.week}`, 1]], [[[w.block, w.deload && 'Deload', w.note].filter(Boolean).join('. '), 7]]];
    for (const d of p.days) {
      rows.push([], fill([[`${d.name}${d.focus ? `, ${d.focus}` : ''}`, 3]], heads.length, 3));
      const warm = warmOf(p, d); if (warm.length) rows.push([['Warm-up: ' + warm.map(x => [x.drill, x.dose].filter(Boolean).join(' ')).join(', '), 7]]);
      rows.push(heads.map(t => [t, 2]));
      resolveDay(p, d, w, STATE).forEach((b, bi) => b.items.forEach((it, ii) => {
        const many = b.items.length > 1, fl = formatLabel(b.format, b.items.length);
        const notes = [ii === 0 && fl ? `${fl}${b.rest ? `, rest ${secs(b.rest)} after each round` : ''}` : '', ii === 0 && b.notes, warmText(it), it.technique && cap(techLabel(it.technique)), it.weekNote, it.alt && cap(it.alt), it.notes].filter(Boolean).join('\n');
        const rest = many && b.format !== 'straight' ? '' : it.rest || b.rest;
        rows.push({ h: tall([notes, 46], [it.name, 32]), cells: [[many ? `${L(bi)}${ii + 1}` : L(bi), 5], [it.name, 4], [Number(it.sets) || '', 5], [it.reps || '', 5], [it.rpe || '', 5], [it.pct ? `${it.pct}%` : '', 5], [rest ? secs(rest) : '', 5], [it.tempo || '', 5], [notes, 4], ['', 6], ['', 6], ['', 6]] });
      }));
    }
    sheets.push({ name: `Week ${w.week}`, widths, rows });
  }
  return zip([
    ['[Content_Types].xml', `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${HEAD}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${sheets.map((s, i) => `<sheet name="${xml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', STYLES],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)]),
  ]);
}
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');

// ---------- PDF ----------
// Text is real text in Helvetica, which every reader has. Names in other scripts can't be written that way,
// so a program that uses them is drawn on a canvas and saved as pictures of the pages instead.
const W = 612, H = 792, M = 44, INK = '#000000', GREY = '#5f6468', ACCENT = '#83fd80', RULE = '#d5dade', PALE = '#e6ffe5';
const REG = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const BOLD = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
const WIN = { '€': 128, '‚': 130, '„': 132, '…': 133, 'Š': 138, 'Œ': 140, 'Ž': 142, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '™': 153, 'š': 154, 'œ': 156, 'ž': 158, 'Ÿ': 159 };
const code = ch => { const n = ch.codePointAt(0); return (n >= 32 && n < 127) || (n >= 160 && n < 256) ? n : WIN[ch] || (/\s/.test(ch) ? 32 : 0); };
const tidy = s => String(s ?? '').normalize('NFC').replace(/[\u200b-\u200f\ufeff]/g, '').replace(/\s+/g, ' ').trim();
const wide = (s, size, bold) => { let w = 0; for (const ch of s) { const c = code(ch); w += c < 127 && c >= 32 ? (bold ? BOLD : REG)[c - 32] : c === 151 || c === 133 || c === 153 ? 1000 : c === 215 ? 584 : (bold ? BOLD : REG)[(ch.normalize('NFD').codePointAt(0) || 110) - 32] || 556; } return (w * size) / 1000; };

export function programPdf(p, markSvg = '') {
  const plainText = [...JSON.stringify(p)].every(code);
  let measure = wide, ctx;
  if (!plainText) { ctx = document.createElement('canvas').getContext('2d'); measure = (s, size, bold) => { ctx.font = `${bold ? 'bold ' : ''}${size}px Helvetica, Arial, sans-serif`; return ctx.measureText(s).width; }; }
  const pages = []; let ops, y;
  const text = (x, ty, s, size = 10, bold = false, color = INK) => ops.push(['t', x, ty, s, size, bold, color]);
  const rect = (x, ry, w, h, color) => ops.push(['r', x, ry, w, h, color]);
  const wrap = (s, w, size, bold) => {
    const out = []; let line = '';
    for (let word of tidy(s).split(' ')) {
      while (measure(word, size, bold) > w && word.length > 1) { // a very long word is cut to fit
        let n = word.length; while (n > 1 && measure(word.slice(0, n), size, bold) > w) n--;
        if (line) { out.push(line); line = ''; } out.push(word.slice(0, n)); word = word.slice(n);
      }
      const next = line ? `${line} ${word}` : word;
      if (measure(next, size, bold) > w && line) { out.push(line); line = word; } else line = next;
    }
    return line ? [...out, line] : out;
  };
  const para = (s, x, w, size, bold, color, lead = 1.35) => { for (const l of wrap(s, w, size, bold)) { room(size * lead); text(x, y + size, l, size, bold, color); y += size * lead; } };
  const newPage = () => {
    ops = []; pages.push(ops); y = M;
    const d = markSvg.match(/ d="([^"]+)"/)?.[1]; if (d) ops.push(['m', M, 24, 20 / 652, d]);
    text(M + 26, 38, 'The S Method', 9, true); rect(M, 50, W - 2 * M, 1, ACCENT); y = 66;
  };
  const room = need => { if (y + need > H - 48) newPage(); };
  const bar = (title, sub) => { room(70); y += 14; rect(M, y, W - 2 * M, 24, INK); text(M + 10, y + 16.500, title, 12, true, '#ffffff'); if (sub) text(M + 20 + measure(title, 12, true), y + 16.500, wrap(sub, W - 2 * M - 40 - measure(title, 12, true), 10)[0] || '', 10, false, '#e3d2a8'); y += 32; };
  const table = (heads, widths, rows) => {
    const xs = widths.map((_, i) => M + widths.slice(0, i).reduce((a, b) => a + b, 0));
    const head = () => { rect(M, y, W - 2 * M, 18, PALE); heads.forEach((t, i) => text(xs[i] + 6, y + 12.5, t, 9, true)); y += 18; };
    room(60); head();
    for (const r of rows) {
      const cells = r.cells.map((c, i) => wrap(c, widths[i] - 12, 10, i === 0)), small = (r.small || []).flatMap(s => wrap(s, W - 2 * M - 12, 8.5));
      const hgt = Math.max(...cells.map(c => c.length), 1) * 13 + small.length * 11.500 + 9;
      if (y + hgt > H - 48) { newPage(); head(); }
      cells.forEach((c, i) => c.forEach((l, k) => text(xs[i] + 6, y + 14 + k * 13, l, 10, i === 0)));
      let sy = y + Math.max(...cells.map(c => c.length), 1) * 13 + 4; small.forEach(l => { text(M + 6, sy + 8.5, l, 8.5, false, GREY); sy += 11.500; });
      if (r.join) rect(M, y + 3, 2, hgt - 5, ACCENT);
      y += hgt; rect(M, y - 1, W - 2 * M, 0.6, RULE);
    }
  };

  newPage();
  y += 8; para(p.title, M, W - 2 * M, 24, true, INK, 1.15);
  para([p.subtitle, `${p.weeks.length} week${p.weeks.length > 1 ? 's' : ''}, ${p.days.length} workout${p.days.length > 1 ? 's' : ''} a week`].filter(Boolean).join('. '), M, W - 2 * M, 11, false, GREY);
  bar('Weeks');
  table(['Week', 'Phase', 'Sets', 'RPE main', 'RPE accessory'], [60, 130, 154, 80, 100], p.weeks.map(w => ({ cells: [String(w.week), w.block || '', `${(setRule[w.sets || 'base'] || setRule.base)}${w.deload ? ', deload' : ''}`, rpeFor({ kind: 'compound' }, w) || '-', rpeFor({ kind: 'isolation' }, w) || '-'], small: w.note ? [w.note] : [] })));
  y += 6; para('RPE is how hard a set feels out of 10. An RPE of 8 means about two more reps were possible.', M, W - 2 * M, 9, false, GREY);

  const usual = usualWeek(p);
  for (const d of p.days) {
    bar(d.name, d.focus);
    const warm = warmOf(p, d); if (warm.length) { para('Warm-up: ' + warm.map(x => [x.drill, x.dose].filter(Boolean).join(' ')).join(', '), M, W - 2 * M, 9, false, GREY); y += 6; }
    const byWeek = p.weeks.map(w => resolveDay(p, d, w, STATE)), rows = [];
    resolveDay(p, d, usual, STATE).forEach((b, bi) => b.items.forEach((it, ii) => {
      const fl = formatLabel(b.format, b.items.length), all = byWeek.map(x => x[bi]?.items[ii]).filter(Boolean), src = d.blocks[bi]?.items[ii] || {};
      const sets = all.map(x => x.sets), uneven = new Set(sets).size > 1;
      const changes = Object.entries(src.byWeek || {}).map(([w, o]) => `Week ${w}: ${[o.reps && `${o.reps} reps`, o.rpe && `RPE ${o.rpe}`, o.pct && `${o.pct}% of 1RM`, o.note].filter(Boolean).join(', ')}`).filter(s => !s.endsWith(': '));
      const tq = src.technique;
      rows.push({ join: !!fl, cells: [it.name, `${it.sets} × ${it.reps || '-'}`, src.rpe || (['compound', 'isolation'].includes(it.kind) && !it.rehab && !src.rehab ? 'By week' : ''), fl ? (ii === b.items.length - 1 ? (b.rest ? secs(b.rest) : 'After') : 'None') : it.rest || b.rest ? secs(it.rest || b.rest) : 'As needed', it.pct ? `${it.pct}%` : it.tempo ? '' : ''],
        small: [ii === 0 && fl ? `${fl}: go straight from one to the next, then rest` : '', ii === 0 && b.notes, uneven ? `Sets by week: ${sets.join(', ')}` : '', it.tempo && `Tempo ${it.tempo}`, warmText(it), tq && `${cap(techLabel(tq))}${tq.fromWeek > 1 ? ` from week ${tq.fromWeek}` : ''}`, ...changes, it.alt && cap(it.alt), it.notes].filter(Boolean) });
    }));
    if (rows.length) table(['Exercise', 'Sets × reps', 'RPE', 'Rest', '% of 1RM'], [234, 100, 70, 60, 60], rows); else para('No exercises yet.', M, 300, 10, false, GREY);
  }
  if (p.stretching?.length) { bar('Cool-down stretches'); table(['Stretch', 'Area', 'How long'], [274, 140, 110], p.stretching.map(s => ({ cells: [s.drill || '', s.area || '', s.dose || ''] }))); }
  for (const r of p.rehab || []) if (r.phases?.length) { bar(r.title || 'Rehab drills'); table(['Drill', 'Phase', 'Sets × reps', 'Weeks'], [214, 130, 110, 70], r.phases.map(f => ({ cells: [f.exercise || '', `${f.phase} ${f.name || ''}`, `${f.sets || 3} × ${f.reps || '-'}`, f.weeks || ''], small: f.notes ? [f.notes] : [] }))); if (r.gate) para(r.gate, M, W - 2 * M, 9, false, GREY); }
  for (const g of p.guide || []) if (g.items?.length) { bar(g.title || 'Guidelines'); g.items.forEach(t => { para(t, M, W - 2 * M, 10, false, INK); y += 4; }); }
  pages.forEach((pg, i) => { ops = pg; const s = `Page ${i + 1} of ${pages.length}`; text(W - M - measure(s, 8.5), H - 28, s, 8.5, false, GREY); });

  return plainText ? writePdf(pages.map(vector)) : writePdf(pages.map(picture));
}
const rgb = c => [1, 3, 5].map(i => (parseInt(c.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');
const n2 = v => String(Math.round(v * 100) / 100);
/** One page as drawing commands. PDF measures up from the bottom of the page. */
const vector = ops => ({ content: ops.map(([k, ...a]) => {
  if (k === 'r') return `${rgb(a[4])} rg ${n2(a[0])} ${n2(H - a[1] - a[3])} ${n2(a[2])} ${n2(a[3])} re f`;
  if (k === 't') return `BT /${a[4] ? 'B' : 'F'} ${a[3]} Tf ${rgb(a[5])} rg ${n2(a[0])} ${n2(H - a[1])} Td <${[...a[2]].map(ch => (code(ch) || 63).toString(16).padStart(2, '0')).join('')}> Tj ET`;
  const [x, ty, s, d] = a, op = { M: 'm', L: 'l' };
  return `q ${rgb(INK)} rg ${s} 0 0 ${-s} ${n2(x - 370 * s)} ${n2(H - ty + 224 * s)} cm ${d.replace(/([ML])\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/g, (_, c, px, py) => `${px} ${py} ${op[c]} `).replace(/Z/g, 'h ')} f* Q`;
}).join('\n') });
function picture(ops) {
  const s = 2.5, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W * s; c.height = H * s;
  g.scale(s, s); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  for (const [k, ...a] of ops) {
    if (k === 'r') { g.fillStyle = a[4]; g.fillRect(a[0], a[1], a[2], a[3]); }
    else if (k === 't') { g.fillStyle = a[5]; g.font = `${a[4] ? 'bold ' : ''}${a[3]}px Helvetica, Arial, sans-serif`; g.fillText(a[2], a[0], a[1]); }
    else { g.save(); g.translate(a[0], a[1]); g.scale(a[2], a[2]); g.translate(-370, -224); g.fillStyle = INK; g.fill(new Path2D(a[3]), 'evenodd'); g.restore(); }
  }
  const bin = atob(c.toDataURL('image/jpeg', 0.85).split(',')[1]);
  return { image: Uint8Array.from(bin, ch => ch.charCodeAt(0)), w: c.width, h: c.height };
}
function writePdf(pages) {
  const parts = [], offs = []; let size = 0;
  const put = b => { b = typeof b === 'string' ? enc.encode(b) : b; parts.push(b); size += b.length; };
  const obj = (n, dict, stream) => { offs[n] = size; put(`${n} 0 obj\n${stream ? dict.replace('>>', `/Length ${stream.length} >>`) : dict}\n`); if (stream) { put('stream\n'); put(stream); put('\nendstream\n'); } put('endobj\n'); };
  put('%PDF-1.4\n%\u00e2\u00e3\n');
  const id = i => 5 + i * 3;
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${id(i)} 0 R`).join(' ')}] >>`);
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  pages.forEach((pg, i) => {
    const n = id(i);
    obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${n + 1} 0 R /Resources << /Font << /F 3 0 R /B 4 0 R >>${pg.image ? ` /XObject << /I ${n + 2} 0 R >>` : ''} >> >>`);
    obj(n + 1, '<< >>', enc.encode(pg.image ? `q ${W} 0 0 ${H} 0 0 cm /I Do Q` : pg.content));
    if (pg.image) obj(n + 2, `<< /Type /XObject /Subtype /Image /Width ${pg.w} /Height ${pg.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode >>`, pg.image);
    else obj(n + 2, 'null');
  });
  const start = size, count = offs.length;
  put(`xref\n0 ${count}\n0000000000 65535 f \n${offs.slice(1).map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
