// One small drawing per kind of food, and the rules that pick it from a food's name.
const P = (d, f) => `<path d="${d}" fill="${f}"/>`;
const C = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const E = (x, y, a, b, f, t = 0) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}"${t ? ` transform="rotate(${t} ${x} ${y})"` : ''}/>`;
const R = (x, y, w, h, r, f, t = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"${t ? ` transform="rotate(${t} ${x + w / 2} ${y + h / 2})"` : ''}/>`;
const L = (d, s, w = 2) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const red = '#d9827f', dred = '#b5616a', org = '#e8a66a', dorg = '#cf8650', yel = '#f0d58a', dyel = '#dcb75f', grn = '#93bf7e', dgrn = '#6d9a62', lgrn = '#c5dfb0', blu = '#a5bde6', dblu = '#7f9bd0', crm = '#f3ead6', dcrm = '#dccfae', brn = '#b98a64', dbrn = '#8a6248', pnk = '#eab0ac', wht = '#f7f5ef', pur = '#a996cf', gry = '#bfc4c6', dgry = '#8f9699';
const leaf = (x, y) => P(`M${x} ${y}c1-4 4-5 7-5 0 4-3 6-7 5z`, dgrn);
const bowl = f => P('M4 16h24c0 7-5 11-12 11S4 23 4 16z', f);
const glass = (f, top = 9) => P('M9 5h14l-2 22H11z', '#e4ebf5') + P(`M${9 + (top - 5) / 11} ${top}h${14 - (top - 5) / 5.5}L21 27H11z`, f);
const can = f => R(9, 5, 14, 22, 3, f) + R(10, 3.5, 12, 3, 1.5, gry) + R(9, 12, 14, 7, 0, wht);
const jar = (f, lid) => R(8, 10, 16, 18, 4, f) + R(9, 5, 14, 5, 2, lid) + R(8, 15, 16, 7, 0, wht);
const bottle = (f, cap) => P('M13 7h6v4c3 2 4 4 4 7v8a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2v-8c0-3 1-5 4-7z', f) + R(12.5, 3, 7, 4, 1.5, cap) + R(9, 18, 14, 6, 0, wht);
const mug = f => R(6, 9, 16, 18, 4, wht) + L('M22 13h2a3 3 0 0 1 3 3v2a3 3 0 0 1-3 3h-2', wht, 2.5) + E(14, 11, 6.5, 2.2, f);
const berry = (x, y, f) => C(x, y, 5.2, f);

export const ART = {
  plate: C(16, 16, 12, '#d9dcd9') + C(16, 16, 7.5, '#f0f1ee'),
  chicken: E(12.5, 12.5, 8.5, 7.5, dorg, 45) + E(11, 10.5, 4, 2.4, org, 45) + L('M18 18l5.5 5.5', crm, 4) + C(25.3, 23.2, 2.6, crm) + C(23.2, 25.3, 2.6, crm),
  steak: P('M6 10c4-6 14-6 18-1 4 4 3 11-1 13-4 3-6 0-10 2C7 26 2 16 6 10z', crm) + P('M8 11c3-4 11-4 14 0 3 3 3 7 0 9-3 2-6 0-9 1-5 1-8-6-5-10z', dred) + C(18.5, 14.5, 2.4, crm),
  mince: E(16, 18, 12, 8, dred) + [[9, 15], [14, 13], [20, 14], [24, 18], [12, 19], [18, 19], [15, 23], [21, 22]].map(([x, y]) => C(x, y, 2.6, red)).join(''),
  bacon: P('M8 4c4 4-2 8 2 12s-2 8 2 12h5c-4-4 2-8-2-12s2-8-2-12z', dred) + P('M17 4c4 4-2 8 2 12s-2 8 2 12h5c-4-4 2-8-2-12s2-8-2-12z', dred) + L('M10.5 4c4 4-2 8 2 12s-2 8 2 12M19.5 4c4 4-2 8 2 12s-2 8 2 12', crm, 1.8),
  ham: E(16, 16, 12, 10, pnk) + E(16, 16, 9, 7, red) + C(16, 16, 2.6, wht),
  sausage: P('M5 11c2-3 5-3 6 0 2 6 6 8 12 8 4 0 4 7 0 7C13 26 6 21 5 13z', dorg) + L('M9 12c2 6 6 9 13 10', org, 1.8),
  fish: P('M3 16c4-7 13-9 19-3l6-5c-1 5-1 11 0 16l-6-5c-6 6-15 4-19-3z', blu) + P('M12 9c2 3 2 11 0 14 5 0 8-2 10-4v-6c-2-2-5-4-10-4z', dblu) + C(8, 14.5, 1.3, '#2b3340'),
  salmon: P('M4 20C6 10 16 6 27 8c1 6-2 14-9 16-6 1-12 0-14-4z', '#e99a7f') + L('M9 20c2-5 6-8 12-9M14 21c2-4 5-6 10-7', '#f6cdbb', 1.8),
  shrimp: L('M22 8C11 5 6 12 8 18c2 6 9 7 12 4', '#eb9c84', 6) + P('M20 25l7 3-3-8z', dred) + L('M11 10l3 4M8.5 15l5 1M11 21l3-3', '#f7d2c4', 1.6) + C(21, 8, 1, '#2b3340'),
  egg: P('M16 4c5 0 9 8 9 14a9 9 0 0 1-18 0C7 12 11 4 16 4z', crm) + C(16, 18, 5, dyel),
  friedegg: P('M9 8c4-5 9-1 12-1 6 0 8 7 5 11-1 3 0 7-5 8-4 1-6-2-10-1-6 0-8-5-7-9 1-3 2-5 5-8z', wht) + C(16, 16, 5, '#efbf5b'),
  milk: P('M10 9l3-5h6l3 5v18a1 1 0 0 1-1 1H11a1 1 0 0 1-1-1z', wht) + P('M10 9l3-5h6l3 5z', dblu) + R(10, 15, 12, 7, 0, blu),
  cheese: P('M3 17L22 6c4 1 7 5 7 11z', yel) + R(3, 17, 26, 9, 1, dyel) + C(10, 21.5, 2, yel) + C(19, 22.5, 2.4, yel) + C(20, 12.5, 1.8, dyel),
  yogurt: P('M7 11h18l-2 15a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2z', wht) + R(5.5, 7, 21, 4.5, 2, blu) + P('M7.8 16h16.4l-.9 6H8.700z', blu),
  butter: P('M4 15l5-5h19l-4 5z', '#f8e6ad') + R(4, 15, 20, 9, 1, yel) + P('M24 15l4-5v9l-4 5z', dyel) + R(2.5, 24, 27, 2.6, 1.3, gry),
  bread: P('M8 27a2 2 0 0 1-2-2V15c-5-3-1-10 5-10h10c6 0 10 7 5 10v10a2 2 0 0 1-2 2z', brn) + P('M9 25V13.500c-4-2-1-6 3-6h8c4 0 7 4 3 6V25z', '#edd3a6'),
  bagel: C(16, 16, 12, dorg) + C(16, 15.2, 11, org) + C(16, 16, 4, '#201f1d') + L('M9 12l1 .6M14 7.600l1 .4M21 9l-.8 1M24 15h-1M9 19l1-.5M20 22l.8.8M14 23l.4-1', crm, 1.6),
  rice: P('M6 16c0-6 4-9 10-9s10 3 10 9z', wht) + L('M11 12l1.500-1M16 10l1.500.7M20 13l1-1M14.500 14h1.500', dcrm, 1.5) + bowl(dblu),
  pasta: L('M7 15c0-7 6-7 6 0M12 15c0-9 8-9 8 0M18 15c0-7 7-7 7 0', yel, 3) + C(16, 10, 3.6, dred) + bowl(wht),
  cereal: [[9, 13], [14, 11], [19, 12], [23, 14], [16, 15]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.400" fill="none" stroke="${org}" stroke-width="2"/>`).join('') + bowl(blu),
  oats: E(16, 16, 12, 4, '#e6d2ac') + bowl(brn) + E(16, 15.5, 10.500, 3, '#ecdcbb') + C(13, 15, 1.700, dblu) + C(18, 14.700, 1.700, dblu),
  grain: L('M16 28V12', dyel, 2) + [[16, 7, 0], [11.5, 12, -35], [20.500, 12, 35], [11.5, 18, -35], [20.500, 18, 35]].map(([x, y, t]) => E(x, y, 2.600, 4.400, yel, t)).join(''),
  pancake: E(16, 24, 12, 4, dorg) + E(16, 20, 12, 4, org) + E(16, 16, 12, 4, dorg) + E(16, 13, 12, 4, org) + R(12.500, 8, 7, 5, 1, yel),
  waffle: R(5, 5, 22, 22, 5, org) + L('M12.300 6v20M19.700 6v20M6 12.300h20M6 19.700h20', dorg, 2),
  pizza: P('M4 9c7-5 17-5 24 0L16 29z', yel) + P('M3 9c7-7 19-7 26 0l-2 3c-6-5-16-5-22 0z', dorg) + C(13, 14.500, 2.300, dred) + C(19, 16, 2.300, dred) + C(15.500, 21, 2, dred),
  burger: P('M4 14C4 7 10 5 16 5s12 2 12 9z', org) + R(3.500, 14.500, 25, 3, 1.500, grn) + R(4, 17.500, 24, 4, 2, dbrn) + P('M4 22h24c0 4-2 5-5 5H9c-3 0-5-1-5-5z', org) + L('M11 9.500l1 .5M16 8l1 .5M21 10l.8.5', crm, 1.500),
  sandwich: P('M3 21L16 6l13 15z', '#edd3a6') + R(3, 21, 26, 2.500, 1.200, grn) + R(3, 23.500, 26, 2, 1, pnk) + R(3, 25.300, 26, 3, 1.500, brn),
  taco: C(12, 11, 3, grn) + C(17, 9, 3, red) + C(22, 12, 3, grn) + P('M3 24C3 14 9 10 16 10s13 4 13 14z', yel) + L('M8 20l1-1M14 16h1M20 19l1 1', dyel, 1.600),
  burrito: R(4, 10, 24, 12, 6, '#edd3a6', -25) + P('M6.500 26C2 22 4 17 8 15l9 9c-3 4-7 5-10.500 2z', gry) + C(24.500, 11, 2.500, grn) + C(23, 8.500, 1.500, red),
  hotdog: R(3, 11, 26, 13, 6.500, org) + R(1.500, 13, 29, 6.500, 3.200, dred) + L('M6 16.500c2-2 3 1 5 0s3 1 5 0 3 1 5 0 3 1 5 0', yel, 1.800),
  fries: [[8, 6], [12, 4], [16, 5], [20, 4], [23, 7]].map(([x, y]) => R(x - 1.500, y, 3.200, 15, .8, yel)).join('') + P('M5 13c6 4 16 4 22 0l-3 14a1.500 1.500 0 0 1-1.500 1h-13A1.500 1.500 0 0 1 8 27z', dred),
  soup: L('M12 4c-2 2 2 3 0 6M19 4c-2 2 2 3 0 6', gry, 1.800) + E(16, 16, 12, 3.500, dorg) + bowl(wht) + E(16, 16, 10, 2.200, org),
  salad: C(10, 12, 5, grn) + C(17, 9.500, 5.500, dgrn) + C(23, 13, 4.500, grn) + C(14, 14, 2.800, red) + bowl(wht),
  sushi: R(5, 9, 22, 16, 5, '#48564c') + E(16, 11, 11, 5.500, wht) + E(16, 11, 4, 2.200, '#e99a7f'),
  tofu: P('M4 13l12-6 12 6-12 6z', wht) + P('M4 13v7l12 6v-7z', dcrm) + P('M28 13v7l-12 6v-7z', crm),
  apple: P('M16 10c-3-3-11-2-11 6 0 6 4 12 8 12 1.500 0 2-.8 3-.8s1.500.8 3 .8c4 0 8-6 8-12 0-8-8-9-11-6z', red) + L('M16 10c0-3 0-4 1-6', dbrn, 2) + leaf(17, 8),
  banana: P('M8 5c0 11 6 17 18 17 2 0 2 3 0 4C13 30 3 20 5 6c0-2 3-3 3-1z', yel) + P('M5 6c0-2 3-3 3-1l.2 3-3.300.5z', dbrn),
  orange: C(16, 17.500, 10.500, org) + leaf(16, 8) + L('M12 14l.5.5M18 21l.5.5M21 15l.5.5', dorg, 1.500),
  lemon: P('M4 17c1-7 7-10 13-9 3 .5 5 2 7 2l4 3c-1 2-1 4-2 6-2 6-9 8-14 6-3-1-4-3-6-3z', yel) + L('M11 13c2-2 4-2.500 6-2.500', wht, 1.800),
  strawberry: P('M16 28C9 25 5 18 6 12c2-4 18-4 20 0 1 6-3 13-10 16z', red) + P('M8 10l5-1 3-5 3 5 5 1-4 3-4-2-4 2z', dgrn) + L('M11 16v1M16 15v1M21 16v1M13.500 21v1M18.500 21v1', yel, 1.700),
  berries: berry(11, 19, dblu) + berry(21, 19, pur) + berry(16, 11.500, dblu) + C(16, 11.500, 1.700, '#5d74a6') + C(11, 19, 1.700, '#5d74a6') + C(21, 19, 1.700, '#7d6aa6'),
  grapes: [[10, 13], [16, 13], [22, 13], [13, 18], [19, 18], [16, 23.500]].map(([x, y]) => C(x, y, 3.800, pur)).join('') + L('M16 10V5', dbrn, 2) + leaf(16.500, 8),
  cherry: L('M10 20C11 12 15 8 21 5M21 20c0-6-1-11 0-15', dgrn, 2) + C(10, 22, 5.500, dred) + C(21.500, 22.500, 5.500, red),
  pineapple: P('M16 11l-7-5 5 1 2-5 2 5 5-1z', dgrn) + E(16, 19.500, 7.500, 9, yel) + L('M10.500 15l10 9M21.500 15l-10 9M9 20l6 7M23 20l-6 7M13 11.500l9 8M19 11.500l-9 8', dorg, 1.200),
  melon: P('M3 11h26c0 9-6 16-13 16S3 20 3 11z', dgrn) + P('M5.500 11h21c0 7-5 13-10.500 13S5.500 18 5.500 11z', red) + L('M11 15v1.500M16 17v1.500M21 15v1.500', '#4a3a36', 1.800),
  peach: C(16, 17.500, 10.500, '#f0b08c') + L('M16 7.500c-3 5-3 12 0 18', red, 1.800) + leaf(17, 8),
  pear: P('M16 7c4 0 4 4 5 7 1 2 4 4 4 8 0 4-4 6-9 6s-9-2-9-6c0-4 3-6 4-8 1-3 1-7 5-7z', lgrn) + L('M16 8c0-2 0-3 1-5', dbrn, 2),
  kiwi: C(16, 16, 12, brn) + C(16, 16, 10, grn) + E(16, 16, 3.500, 4.500, crm) + L('M16 9v.8M16 22.500v.8M9.500 16h.8M22 16h.8M11.500 11.500l.5.5M20.500 20.500l.5.5M20.500 11.500l-.5.5M11.500 20.500l.5-.5', '#34402e', 1.500),
  dried: E(11, 13, 6, 4.500, dbrn, -20) + E(21, 14, 6, 4.500, brn, 20) + E(16, 22, 6.500, 4.500, dbrn) + L('M8 13l4-1M18 13l4 1M13 22h5', dcrm, 1.200),
  avocado: P('M16 3c5 0 5 5 7 9 2 3 3 5 3 8 0 5-5 8-10 8S6 25 6 20c0-3 1-5 3-8 2-4 2-9 7-9z', dgrn) + P('M16 6c3 0 4 4 5 7 1 2 2.500 4 2.500 7 0 4-3.500 5.500-7.500 5.500S8.500 24 8.500 20c0-3 1.500-5 2.500-7 1-3 2-7 5-7z', '#dbe6a8') + C(16, 19.500, 4, brn),
  tomato: P('M16 9C10 6 4 10 4 17s6 11 12 11 12-4 12-11S22 6 16 9z', red) + P('M16 10l-6-3 5 .5L16 4l1 3.500 5-.5z', dgrn),
  carrot: P('M10 11c4-3 8-1 10 1 2 3 0 6-3 8L4 28l5-13c0-2 0-3 1-4z', org, 0) + P('M19 12c-1-5 1-8 3-9 0 3 0 4 0 5 2-2 4-3 7-2-2 1-3 2-4 3 2 0 3 1 4 3-4 1-7 2-10 0z', dgrn) + L('M12 15l3 2M10 20l2 1.500', dorg, 1.600),
  broccoli: R(13, 17, 6, 11, 2, lgrn) + C(9, 15, 5, dgrn) + C(23, 15, 5, dgrn) + C(16, 10, 6, dgrn) + C(16, 16.500, 5, grn),
  leafy: P('M16 29C6 24 4 14 10 8c3-3 9-3 12 0 6 6 4 16-6 21z', grn) + L('M16 28V9M16 15l-4-3M16 15l4-3M16 21l-5-3M16 21l5-3', lgrn, 1.600),
  corn: E(16, 13.500, 5.500, 11, yel) + L('M13.500 5v14M18.500 5v14M11 9h10M11 14h10', dyel, 1.200) + P('M16 29C8 27 6 20 7 13c5 3 8 8 9 16zM16 29c8-2 10-9 9-16-5 3-8 8-9 16z', grn),
  potato: P('M6 13C9 5 20 4 25 11c4 6 1 14-6 15C10 28 3 21 6 13z', '#d3ab7a') + L('M12 13l1 .5M19 11l1 .7M21 18l1-.3M13 20l1 .4', dbrn, 1.700),
  sweetpotato: P('M2 17C6 9 14 6 21 8c4 1 6 4 9 6-2 7-9 12-17 11-4 0-9-4-11-8z', '#d58a68') + L('M10 14l2-1M17 12l2 .2M14 20l2 .3M22 16l1.500-.5', '#a8614a', 1.700),
  onion: P('M16 5c1 5 11 7 11 14 0 6-5 8-11 8S5 25 5 19C5 12 15 10 16 5z', '#c9a3bd') + L('M16 11c-5 4-6 10-2 15M16 11c5 4 6 10 2 15', wht, 1.500),
  garlic: P('M16 4c0 5 10 8 10 16 0 5-4 7-10 7S6 25 6 20C6 12 16 9 16 4z', wht) + L('M16 10c-3 5-4 11-2 16M16 10c3 5 4 11 2 16', dcrm, 1.500),
  pepper: P('M16 10c-3-3-11-2-11 5 0 6 3 13 6 13 2 0 3-1 5-1s3 1 5 1c3 0 6-7 6-13 0-7-8-8-11-5z', red) + L('M16 11c-1 5-1 10 0 15', dred, 1.600) + L('M16 10c0-3 1-5 4-6', dgrn, 3),
  mushroom: R(12, 15, 8, 13, 3, crm) + P('M3 17C3 9 9 5 16 5s13 4 13 12c-6 2-20 2-26 0z', brn) + C(11, 11, 1.800, dcrm) + C(19, 10, 2.200, dcrm),
  cucumber: R(2, 11, 28, 11, 5.500, dgrn, -35) + E(9, 21.500, 5, 5.500, lgrn, -35) + C(8, 21, .8, dgrn) + C(10.500, 22, .8, dgrn) + C(9.500, 19.500, .8, dgrn),
  eggplant: P('M19 9c5 2 8 7 5 13-3 7-13 8-17 4-4-5 0-10 5-12 3-1 4-4 7-5z', '#8a78b4') + P('M16 11c0-4 3-6 6-6l3-3 1 1-2 3c1 3 0 6-3 8-1-2-3-3-5-3z', dgrn),
  asparagus: L('M11 29V12M21 29V12', grn, 3.600) + L('M16 29V9', dgrn, 3.600) + E(11, 9, 2.600, 5, dgrn) + E(21, 9, 2.600, 5, dgrn) + E(16, 6.500, 2.800, 5, '#577f4f'),
  greenbean: L('M5 23C12 25 22 19 26 8', dgrn, 5) + L('M6 12C10 17 20 24 27 23', grn, 5),
  peas: P('M3 14c9 9 18 9 26 0 0 9-6 13-13 13S3 23 3 14z', dgrn) + C(10, 18, 3.300, lgrn) + C(16, 20, 3.600, lgrn) + C(22, 18, 3.300, lgrn),
  beans: E(11, 11.500, 6, 4.200, dred, -30) + E(21.500, 15, 6, 4.200, dbrn, 35) + E(12.500, 22, 6, 4.200, red, 10) + L('M10 10.500l3-1.300M20 13.500l2.500 1.500M11 21.500h3', crm, 1.400),
  nuts: P('M9 5c5 1 8 7 7 13-1 3-5 4-8 2C3 17 3 7 9 5z', brn) + P('M23 12c4 2 6 8 3 12-2 3-6 3-8 1-3-4 0-12 5-13z', dbrn) + L('M9 9c-1 3-1 6 0 8M22 16c-1 2-1 4 0 6', dcrm, 1.500),
  peanut: P('M12 4c5-1 7 4 6 8 0 2 1 3 3 4 5 2 6 10 0 12-6 1-9-3-9-7 0-3-1-4-3-6C6 11 7 5 12 4z', '#dcb27a') + L('M11 9h3M13 13h3M16 20h4M17 24h4', brn, 1.500),
  seeds: [[10, 9, -20], [20, 8, 25], [15, 16, 0], [23, 18, -30], [8, 21, 30], [17, 25, 70]].map(([x, y, t]) => E(x, y, 2.300, 3.800, dcrm, t)).join(''),
  nutbutter: jar(brn, dred),
  jam: jar(dred, crm),
  honey: P('M7 12c0-3 18-3 18 0 3 4 3 11 0 14-1 2-17 2-18 0-3-3-3-10 0-14z', '#e7b65c') + R(8, 5, 16, 5, 2, crm) + R(7, 15, 18, 6, 0, crm),
  sugar: P('M5 14l8-4 8 4-8 4z', wht) + P('M5 14v8l8 4v-8z', '#d8dcdf') + P('M21 14v8l-8 4v-8z', '#e9ecee') + P('M20 9l4-2 4 2-4 2z', wht) + P('M20 9v4l4 2v-4zM28 9v4l-4 2v-4z', '#d8dcdf'),
  oil: P('M13 7h6v5c4 2 5 4 5 8v6a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2v-6c0-4 1-6 5-8z', '#dfe4a4') + P('M8 19h16v7a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2z', '#c3cb6c') + R(12.500, 3, 7, 4, 1.500, dgrn),
  sauce: bottle(dred, crm),
  mustard: bottle(dyel, dred),
  dressing: bottle(crm, dgrn),
  dip: E(16, 15, 12, 5, '#e2c691') + bowl(dgry) + E(16, 15.500, 10, 3.200, '#ecd7ac') + L('M12 15.500c2-2 6-1.500 7 0', dorg, 1.500),
  spice: R(9, 11, 14, 17, 3, '#e4ebf5') + R(9, 16, 14, 12, 3, dorg) + R(9, 5, 14, 6, 2, dgry) + L('M13 7.500v.5M16 7.500v.5M19 7.500v.5', wht, 1.500),
  cookie: C(16, 16, 12, '#d9ad78') + C(11, 12, 2.100, dbrn) + C(19, 10, 1.800, dbrn) + C(21, 18, 2.200, dbrn) + C(13, 20, 2, dbrn) + C(17, 15.500, 1.500, dbrn),
  cracker: R(5, 5, 22, 22, 3, '#e6c48c') + [[11, 11], [16, 11], [21, 11], [11, 16], [16, 16], [21, 16], [11, 21], [16, 21], [21, 21]].map(([x, y]) => C(x, y, 1.100, brn)).join(''),
  pretzel: L('M10 25C22 21 27 6 20 7c-5 1-4 10-4 10s1-9-4-10C5 6 10 21 22 25', dorg, 3.400),
  cake: P('M4 17L23 8c4 2 5 5 5 9z', pnk) + R(4, 17, 24, 10, 1.500, '#edd3a6') + R(4, 20.500, 24, 2.600, 0, red) + C(21, 8, 2.700, dred),
  muffin: P('M8 17h16l-2.500 11h-11z', blu) + P('M6 17c-3-4 1-7 4-7 1-5 11-5 12 0 3 0 7 3 4 7z', org) + C(12.500, 12.500, 1.400, dbrn) + C(18, 10.500, 1.400, dbrn) + C(20, 14.500, 1.300, dbrn) + L('M12.500 19.500l.8 6.500M19.500 19.500l-.8 6.500', dblu, 1.300),
  croissant: P('M3 22C4 11 11 6 16 6s12 5 13 16c0 3-4 3-5 0-1-4-4-6-8-6s-7 2-8 6c-1 3-5 3-5 0z', org) + L('M11 8l1.500 8.500M21 8l-1.500 8.500M5.500 14l4 4.500M26.500 14l-4 4.500', dorg, 1.700),
  donut: C(16, 16, 12, org) + P('M16 5c6 0 11 5 11 11 0 3-2 2-3 5s-4 1-6 3-5 0-7-1-4-1-5-4S5 5 16 5z', pnk) + C(16, 16, 4, '#201f1d') + L('M10 11l1.500 1M20 8l1 1.500M23 15h1.700M10 19l1.500-.8M19 22l1.400.7', wht, 1.700),
  pie: P('M4 16c2-8 22-8 24 0z', org) + L('M11 12l1 2M16 11v2.500M21 12l-1 2', dbrn, 1.600) + R(2.500, 15.500, 27, 3.500, 1.700, dorg) + P('M5 19h22l-3 7H8z', gry),
  icecream: P('M9 16h14l-7 14z', '#dcae74') + C(16, 11, 8, pnk) + R(7, 14, 18, 4, 2, pnk) + L('M13 20l5 5M19 20l-4 5', brn, 1.200),
  pudding: P('M9 9h14l4 15H5z', yel) + P('M9 9h14l1.500 5c-2 2-3-1-5 1s-4-2-6 0-4-1-6-1z', dbrn) + R(3, 24, 26, 2.800, 1.400, gry),
  chocolate: R(7, 4, 18, 24, 2, dbrn) + R(9, 6, 6.300, 5.500, 1, brn) + R(16.700, 6, 6.300, 5.500, 1, brn) + R(9, 13, 6.300, 5.500, 1, brn) + R(16.700, 13, 6.300, 5.500, 1, brn) + R(7, 20, 18, 8, 2, dred),
  candy: P('M8 13L2 9v14l6-4zM24 13l6-4v14l-6-4z', red) + C(16, 16, 8.500, pnk) + L('M12 11c5 2 7 6 6 12M17 9c4 3 5 6 5 9', red, 2),
  bar: R(3, 10, 26, 12, 3, brn, -20) + L('M9 19l1-1M14 16.500l1.500.5M19 15l1-1M22 12.500l1 .5M13 20l1-.5', crm, 1.800),
  chips: P('M7 6h18l-1.500 10L25 27H7l1.500-11z', dyel) + R(7, 4, 18, 3.500, 1, dorg) + R(7, 25.500, 18, 3, 1, dorg) + E(16, 16, 5.500, 4, crm, -20),
  popcorn: C(10, 10, 4, crm) + C(16, 7.500, 4.500, wht) + C(22, 10, 4, crm) + C(13, 12, 3.500, wht) + C(19, 12, 3.500, yel) + P('M7 13h18l-3 15H10z', wht) + P('M11 13h3l.5 15h-2.500zM18 13h3l-1 15h-2.500z', red),
  coffee: mug(dbrn), tea: mug('#d59a5c') + L('M15 10v7', dgry, 1.300) + R(13, 17, 4, 5, .8, grn),
  hotchoc: mug('#6f4c38') + C(12, 10.500, 1.600, wht) + C(16, 10.800, 1.600, pnk),
  juice: glass(org) + L('M18 12l3-9', red, 2),
  soda: can(red),
  energy: can(dblu),
  water: P('M16 3c5 7 9 11 9 16a9 9 0 0 1-18 0c0-5 4-9 9-16z', blu) + L('M11.500 19c0 3 1.500 4.500 4 5', wht, 1.800),
  beer: R(6, 9, 16, 19, 3, '#e7b65c') + L('M22 14h3a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-3', '#e7b65c', 2.500) + C(9, 8.500, 3.500, wht) + C(14, 7, 4, wht) + C(19, 8.500, 3.500, wht) + L('M11 15v8M17 15v8', yel, 1.800),
  wine: P('M9 4h14c1 8-1 13-7 13S8 12 9 4z', '#e4ebf5') + P('M8.800 9h14.400c-.5 5-2.500 8-7.200 8s-6.700-3-7.200-8z', dred) + R(15, 17, 2, 9, 0, '#e4ebf5') + R(10, 26, 12, 2.200, 1.100, '#e4ebf5'),
  cocktail: P('M4 6h24L16 19z', '#e4ebf5') + P('M7 9h18l-9 10z', pnk) + R(15, 18, 2, 8, 0, '#e4ebf5') + R(10, 26, 12, 2.200, 1.100, '#e4ebf5') + C(22, 6, 3, grn),
  shake: P('M9 10h14l-1.500 17a1.500 1.500 0 0 1-1.500 1h-8a1.500 1.500 0 0 1-1.500-1z', pnk) + R(7.500, 7, 17, 4, 2, wht) + L('M17 7l2-5', red, 2.200),
  protein: P('M8 10h16v16a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2z', '#4c5057') + R(7, 5, 18, 5.500, 2, dgry) + R(8, 14, 16, 9, 0, '#e2cf9f') + L('M12 18.500h8M12 16.500v4M20 16.500v4', '#4c5057', 1.800),
};

// Finished dishes and drinks win over the ingredients named inside them.
const DISH = [
  // Brands whose names don't say what the food is, and wording that would mislead.
  ['cookie', /\boreos?\b(?!.*(muffin|cake|ice cream|shake|bar))|chips ahoy|digestives?\b|sandwich (biscuits?|cookies?)/], ['chips', /pringles|\blay'?s\b|ruffles|cheetos|tostitos|miss vickie/], ['cracker', /\britz\b|triscuit|goldfish|wheat thins/],
  ['nutbutter', /nutella/], ['bar', /quest bar|kind bar|clif|rxbar|larabar|nature valley/], ['chocolate', /coffee crisp|aero\b|smarties|cadbury|toblerone|ferrero/], ['cereal', /shreddies|special k|froot loops|cinnamon toast crunch|raisin bran|\bvector\b/], ['soda', /dr\.? pepper|7 ?up\b|fanta\b|mountain dew/], ['protein', /isopure|muscle milk/], ['milk', /fairlife(?!.*(protein|power))/], ['shake', /premier protein|core power|\bensure\b/], ['coffee', /tim hortons (original|dark)|double[- ]double/],
  ['dressing', /\bdressing|mayonnaise|\bmayo\b|tartar sauce|aioli/], ['mustard', /^mustard(?! (green|spinach))/], ['nutbutter', /(peanut|almond|nut|cashew|sunflower|seed) butters?\b(?!.*(sandwich|cookie|cup|bar|cracker|candy|cereal))/],
  ['pizza', /pizza|calzone|flatbread/], ['burger', /burger|big mac|whopper|quarter pounder/], ['hotdog', /hot ?dog|frankfurter|corn dog/], ['fries', /french fries|\bfries\b|tater tots|hash ?browns?|onion rings/],
  ['chips', /\b(potato|tortilla|corn|pita|bagel|banana|vegetable|shrimp|sweet potato) chips|\bchips\b(?!.*chocolate)|doritos|nachos|cheese puffs|corn nuts/], ['popcorn', /popcorn/], ['pretzel', /pretzel/],
  ['burrito', /burrito|enchilada|\bwraps?\b|tamale|chimichanga|egg roll|spring roll|quesadilla|fajita/], ['taco', /\btacos?\b|tostada/], ['sandwich', /sandwich|\bsub\b|panini|gyro|\bblt\b|sloppy joe|croque/],
  ['sushi', /sushi|sashimi|california roll/], ['icecream', /ice cream|frozen yogurt|sherbet|sorbet|gelato|popsicle|ice pop|sundae/], ['cake', /\bcakes?\b(?!.*(rice cake|fish|crab|tuna|salmon))|cupcake|brownie|cheesecake|frosting|icing/],
  ['donut', /dough?nuts?\b/], ['muffin', /muffin(?!.*english)(?<!english muffin)|cupcake/], ['croissant', /croissant|danish|pastry|turnover|strudel|cinnamon roll|sweet roll|scone/], ['pie', /\bpies?\b|\btarts?\b|cobbler/], ['cookie', /cookies?\b|biscotti|wafer/],
  ['bar', /\bbars?\b(?!.*(salad bar))|granola bar/], ['cracker', /crackers?\b|rice cake|crispbread|matzo/], ['pancake', /pancakes?\b(?!.*syrup)|crepe|french toast/], ['waffle', /waffle/], ['cereal', /\bcereals?\b(?!.*cooked)|granola|muesli|cheerios|corn flakes/],
  ['oats', /oatmeal|porridge|\boats?\b(?! milk)|cream of wheat|grits|cereal, cooked/], ['soup', /\bsoups?\b|chowder|\bstews?\b|broth|bouillon|\bchili\b(?! pepper)|gumbo|curry|\bstock\b|ramen|\bpho\b/], ['salad', /\bsalads?\b|coleslaw|slaw/],
  ['pasta', /pasta|mac and cheese|spaghetti(?! squash| sauce)|macaroni|lasagna|noodles?|ravioli|tortellini|fettuc|linguini|alfredo|gnocchi|penne/],
  ['protein', /protein (powder|supplement|isolate)|whey|powder mix|casein/], ['shake', /\bshakes?\b|milkshake|smoothie|nutritional drink/], ['energy', /energy drink|red bull|monster|gatorade|powerade|sports drink/],
  ['beer', /\bbeer\b|\bale\b|lager/], ['wine', /\bwines?\b|champagne|sangria/], ['cocktail', /vodka|\brum\b|whisk|tequila|\bgin\b|cocktail|margarita|martini|liqueur|daiquiri|colada|distilled/], ['coffee', /coffee(?! ?cake)|espresso|latte|cappuccino|mocha/], ['tea', /^(green |black |iced )?teas?\b|beverages, tea|kombucha/],
  ['hotchoc', /hot chocolate|cocoa|chocolate milk/], ['juice', /juice|nectar|lemonade|fruit punch|fruit drink|cider/], ['soda', /\bsoda\b|soft drink|\bcola\b|coke|pepsi|root beer|ginger ale|sprite|carbonated/],
  ['milk', /\bmilks?\b(?!.*(chocolate candy|candies|crab))|creamer|half and half|soymilk|kefir|vitasoy/], ['yogurt', /yogurt|sour cream/], ['pudding', /pudding|custard|\bflan\b|gelatin|mousse/], ['dip', /hummus|guacamole|\bdips?\b|tahini|pesto|salsa/],
  ['jam', /\bjams?\b|jelly(?!fish)|preserves|marmalade/], ['honey', /\bhoney\b(?!dew)(?!.*(roasted|ham|bread|mustard))|syrups?\b(?! pack)|molasses|agave/], ['sauce', /\bsauces?\b|ketchup|catsup|gravy|relish|vinegar/], ['oil', /\boils?\b(?!.*(roasted|cooked|canned|drained|popped|fried|with|packed))|shortening|\blard\b/],
  ['bread', /\bbreads?\b(?! pudding)/], ['chocolate', /chocolate|m&m|snickers|kit kat|reese|twix/], ['candy', /cand(y|ies)|gum\b|marshmallow|caramel|lollipop|licorice/],
];
const ITEM = [
  ['friedegg', /^eggs?\b.*(fried|scrambled|omelet)|fried egg|omelet/], ['eggplant', /eggplant|aubergine/], ['egg', /\beggs?\b/], ['bacon', /bacon/], ['ham', /\bham\b|prosciutto|bologna|salami|lunch ?meat|luncheon|pastrami|\bdeli\b|mortadella/], ['sausage', /sausage|bratwurst|chorizo|kielbasa|pepperoni|wurst|jerky/],
  ['chicken', /chicken|turkey|\bduck\b|goose|quail|poultry|nugget|\bhen\b/], ['mince', /\bground (beef|turkey|chicken|pork|lamb|bison|veal)|beef, ground|meatballs?|meat ?loaf|minced/], ['steak', /beef|steak|\bveal\b|lamb|venison|bison|pork|\bribs?\b|roast\b|game meat|ostrich|goat|\bmeat\b|liver/],
  ['shrimp', /shrimp|prawn|lobster|crab|crayfish|scampi|crustacean/], ['salmon', /salmon|trout/], ['fish', /\bfish\b|tuna|\bcod\b|tilapia|halibut|sardine|anchov|mackerel|haddock|herring|bass\b|catfish|squid|octopus|mollusk|clam|oyster|scallop|mussel|seafood|roe\b/],
  ['cheese', /cheese|parmesan|mozzarella|cheddar|ricotta|paneer/], ['butter', /\bbutter\b(?! ?bean)|margarine|\bghee\b/], ['yogurt', /\bcream\b(?! cheese)/], ['tofu', /tofu|tempeh|seitan|\bsoy\b/], ['bagel', /bagel/], ['bread', /bread|toast|\brolls?\b|\bbuns?\b|english muffin|baguette|\bpita\b|naan|biscuit|crouton|stuffing/], ['taco', /tortilla/],
  ['rice', /\brice\b|risotto|couscous|quinoa/], ['grain', /wheat|barley|bulgur|\bflour\b|bran\b|\brye\b|cornmeal|millet|farro|spelt|\bgrain/],
  ['sweetpotato', /sweet ?potato|\byams?\b/], ['potato', /potato|cassava|\btaro\b|turnip|parsnip|rutabaga/], ['strawberry', /strawberr/], ['berries', /berr(y|ies)|currant|acai/], ['cherry', /cherr(y|ies)/], ['grapes', /\bgrapes?\b/], ['orange', /\boranges?\b|grapefruit|tangerine|clementine|mandarin/], ['lemon', /lemon|\blimes?\b/], ['pineapple', /pineapple/],
  ['melon', /melon|cantaloupe|honeydew/], ['peach', /peach|apricot|nectarine|mango|papaya|\bplums?\b|persimmon|guava/], ['pear', /\bpears?\b/], ['kiwi', /kiwi/], ['dried', /raisin|\bdates?\b|\bprunes?\b|\bfigs?\b|dried fruit/], ['banana', /banana|plantain/], ['apple', /\bapples?\b|applesauce/], ['avocado', /avocado/],
  ['tomato', /tomato/], ['carrot', /carrot/], ['broccoli', /broccoli|cauliflower/], ['asparagus', /asparagus/], ['greenbean', /green beans?|string beans?|snap beans?|\bokra\b/], ['corn', /\bcorn\b|hominy/], ['garlic', /garlic|ginger/], ['onion', /onions?\b|shallot|leek|\bbeets?\b|radish/], ['mushroom', /mushroom/], ['cucumber', /cucumber|zucchini|squash|pickle|celery/], ['spice', /\bspices?\b|\bsalt\b(?! added)(?=$|,)|pepper, black|cinnamon|seasoning|paprika|oregano|\bbasil\b/], ['pepper', /peppers?\b|jalape/],
  ['leafy', /spinach|lettuce|\bkale\b|cabbage|\bgreens\b|chard|collards|arugula|bok choy|brussels|seaweed|\bherbs?\b|parsley|cilantro|\bleaves\b|\bcress\b|artichoke|vegetable|sprouts/], ['peas', /\bpeas?\b|edamame/], ['beans', /\bbeans?\b|lentil|chickpea|legume|garbanzo|falafel|soybean/], ['peanut', /peanut/], ['seeds', /\bseeds?\b/], ['nuts', /\bnuts?\b|almond|cashew|walnut|pecan|pistachio|hazelnut|macadamia|coconut|trail mix/],
  ['sugar', /\bsugars?\b|sweetener|stevia/], ['water', /\bwater\b|\bice\b/], ['berries', /fruit/], ['juice', /beverage|drink/],
];
const cache = new Map();
/** Which drawing suits this food. Looks at the first words, then the main name, then at what it comes with. */
export function iconFor(name) {
  const n = String(name || '').toLowerCase(); if (cache.has(n)) return cache.get(n);
  const main = n.replace(/\(.*?\)/g, ' ').split(/ with | without |, no |, made with|, for use/)[0];
  const first = s => { let best = null; for (const [k, re] of ITEM) { const i = s.search(re); if (i >= 0 && (!best || i < best.i)) best = { k, i }; } return best?.k; };
  const k = DISH.find(([, re]) => re.test(main.split(',')[0]))?.[0] || DISH.find(([, re]) => re.test(main))?.[0] || first(main) || DISH.find(([, re]) => re.test(n))?.[0] || first(n) || 'plate';
  if (cache.size > 2000) cache.clear();
  cache.set(n, k); return k;
}
export const foodIcon = name => `<span class="fi" aria-hidden="true"><svg viewBox="0 0 32 32">${ART[iconFor(name)]}</svg></span>`;
