// Calorie and macro logic. Pure functions: no storage, no page access, so it can be tested on its own.
// Rules follow the coaching notes in .claude/skills/nutrition-coaching/references/coaching-rules.md.

export const KG = 0.45359237;
const DAY = 864e5, KCAL_PER_KG = 7700; // the "3,500 kcal per lb" estimate
const parse = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const addDays = (s, n) => new Date(parse(s) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / DAY);
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const r5 = x => Math.round(x / 5) * 5;
const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

export const ACTIVITY = [
  { k: 'desk', label: 'Mostly sitting', short: 'Sitting', hint: 'Desk job, little walking', x: 1.4 },
  { k: 'light', label: 'Lightly active', short: 'Light', hint: 'Some walking most days', x: 1.6 },
  { k: 'active', label: 'Active', hint: 'On your feet most of the day', x: 1.8 },
  { k: 'very', label: 'Very active', short: 'Very', hint: 'Physical job or daily sport', x: 2.0 },
];
export const LEVELS = [
  { k: 'beginner', label: 'Beginner', hint: 'Lifts go up most weeks' },
  { k: 'intermediate', label: 'Intermediate', hint: 'Lifts go up month to month' },
  { k: 'advanced', label: 'Advanced', hint: 'Progress shows over many months' },
];
// Loss: % of bodyweight per week. Gain: % per month, by training experience.
const LOSS = { gentle: 0.5, steady: 0.7, fast: 1 };
const GAIN = { beginner: { gentle: 1, steady: 1.25, fast: 1.5 }, intermediate: { gentle: 0.5, steady: 0.75, fast: 1 }, advanced: { gentle: 0.2, steady: 0.35, fast: 0.5 } };
export const PACES = [['gentle', 'Gentle'], ['steady', 'Steady'], ['fast', 'Faster']];
export const STYLES = [['balanced', 'Balanced'], ['carb', 'Higher carb'], ['fat', 'Lower carb']];

/** Weekly loss in kg: the client's own amount, or for plans made before the slider, their old pace. */
export const perWeekFor = pr => pr.perWeekKg || (pr.kg * (LOSS[pr.pace] || LOSS.steady)) / 100;

/** Target rate in % of bodyweight per week. Negative means losing. */
export function rateFor(pr) {
  if (pr.goal === 'lose') return -(perWeekFor(pr) / pr.kg) * 100;
  if (pr.goal === 'gain') return GAIN[pr.level || 'intermediate'][pr.pace || 'steady'] / 4.345;
  return 0;
}
export const bmi = (kg, cm) => kg / (cm / 100) ** 2;
/** Weight used for per-kg targets, so a high body-fat level doesn't inflate them. */
export const refKg = pr => Math.min(pr.kg, 27 * (pr.cm / 100) ** 2);
export const bmr = pr => 10 * pr.kg + 6.25 * pr.cm - 5 * pr.age + (pr.sex === 'f' ? -161 : 5);
export function maintenance(pr) {
  const x = ACTIVITY.find(a => a.k === pr.activity)?.x || 1.6;
  return bmr(pr) * (x - ((pr.days ?? 4) < 3 ? 0.1 : 0));
}
/** A client who needs a professional's input first gets maintenance only, with no automatic changes. */
export const limited = pr => !!pr.care || pr.age < 18;

// Daily minimums by height, in grams: [cm, protein, fat]. Between two heights the value is worked out in proportion.
const BY_HEIGHT = {
  m: [[160, 135, 45], [168, 150, 52], [175, 165, 60], [183, 185, 70], [191, 205, 81], [198, 230, 93]],
  f: [[145, 90, 45], [152, 100, 50], [160, 115, 57], [168, 130, 65], [175, 145, 74], [183, 165, 85]],
};
function byHeight(pr, i) {
  const t = BY_HEIGHT[pr.sex === 'f' ? 'f' : 'm'], cm = clamp(pr.cm, t[0][0], t[t.length - 1][0]);
  const k = Math.max(1, t.findIndex(x => x[0] >= cm)), a = t[k - 1], b = t[k];
  return a[i] + ((b[i] - a[i]) * (cm - a[0])) / (b[0] - a[0]);
}
/** Protein never drops below this while losing, even when calories are tight. */
export const proteinMin = pr => r5(Math.max(byHeight(pr, 1), (refKg(pr) / KG) * 0.73));
/** Fat to aim for at least: by height, but no more than a quarter of the calories (a fifth on the higher-carb split). */
export const fatMin = (pr, kcal, style = 'balanced') => Math.round(Math.max(minimums(pr).f, Math.min(byHeight(pr, 2), (kcal * (style === 'carb' ? 0.2 : 0.25)) / 9)));

export const proteinFor = pr => {
  const perLb = pr.goal === 'lose' ? 1.1 : 0.9;
  if (bmi(pr.kg, pr.cm) >= 30 && pr.goal === 'lose' && pr.cm >= 158 && pr.cm <= 193) return r5(pr.cm);
  const p = r5((refKg(pr) / KG) * perLb);
  return pr.goal === 'lose' ? Math.max(p, r5(byHeight(pr, 1))) : p;
};
const fatShare = (goal, style) => (style === 'fat' ? 0.38 : style === 'carb' ? (goal === 'lose' ? 0.16 : 0.2) : goal === 'lose' ? 0.22 : 0.25);
export const minimums = pr => ({ f: Math.ceil((refKg(pr) / KG) * 0.25), c: Math.ceil((refKg(pr) / KG) * 0.5) });
export const kcalOf = m => m.p * 4 + m.c * 4 + m.f * 9;

/** The least this app will ever suggest. */
export function floorFor(pr, p = proteinFor(pr)) {
  const m = minimums(pr);
  return Math.max(pr.sex === 'f' ? 1200 : 1500, p * 4 + m.f * 9 + m.c * 4);
}
/** Split calories into macros. `custom` = { p, share } keeps the client's own protein and fat share. */
export function split(kcal, pr, style = 'balanced', custom = null) {
  const m = minimums(pr);
  const low = custom ? 0 : fatMin(pr, kcal, style);
  let p = custom?.p ?? proteinFor(pr);
  // Tight calories: protein gives way first, down to its own minimum, so fat and carbs keep theirs.
  if (!custom) p = Math.min(p, Math.max(proteinMin(pr), Math.floor((kcal - low * 9 - m.c * 4) / 20) * 5));
  let f = Math.max(low, (kcal * (custom?.share ?? fatShare(pr.goal, style))) / 9);
  const room = kcal - p * 4 - (custom ? 0 : m.c * 4);
  f = r5(clamp(f, 0, Math.max(0, room / 9)));
  if (!custom) f = Math.max(f, Math.ceil(m.f / 5) * 5);
  const c = Math.max(0, r5((kcal - p * 4 - f * 9) / 4));
  return { p, c, f, kcal: p * 4 + c * 4 + f * 9 };
}

const atLeast = (t, min) => { while (t.kcal < min) { t.c += 5; t.kcal += 20; } return t; };

/** Starting calories and macros for a profile. */
export function buildPlan(pr, style = 'balanced') {
  const keep = maintenance(pr), rate = limited(pr) ? 0 : rateFor(pr);
  const want = keep + (rate / 100) * pr.kg * (KCAL_PER_KG / 7);
  const floor = floorFor(pr);
  const kcal = Math.max(want, Math.min(floor, keep));
  const t = atLeast(split(kcal, pr, style), Math.min(floor, keep) - 1);
  const real = ((t.kcal - keep) * 7) / KCAL_PER_KG / pr.kg * 100;
  return { keep: Math.round(keep / 10) * 10, rate: want < kcal - 20 ? Math.min(0, real) : rate, slowed: want < kcal - 20, targets: t, style };
}
export function weeksToGoal(kg, goalKg, rate) {
  if (!rate || Math.sign(goalKg - kg) !== Math.sign(rate) || !goalKg) return null;
  const w = Math.log(goalKg / kg) / Math.log(1 + rate / 100);
  return Math.ceil(w + (rate < 0 && w > 10 ? Math.floor(w / 8) : 0)); // a week at maintenance about every 8 weeks
}
/** Reasons a goal shouldn't be set as entered. */
export function goalProblem(pr) {
  if (pr.goal === 'maintain') return '';
  if (!pr.goalKg) return 'Enter how much you want to change.';
  if (pr.goal === 'lose' && pr.goalKg >= pr.kg) return 'Your goal weight should be below your current weight.';
  if (pr.goal === 'gain' && pr.goalKg <= pr.kg) return 'Your goal weight should be above your current weight.';
  if (pr.goal === 'lose' && bmi(pr.goalKg, pr.cm) < 18.5) return 'low';
  if (pr.goal === 'lose' && pr.goalKg < pr.kg * 0.6) return 'That is a very large change. Set a first step, then a new goal when you reach it.';
  if (pr.goal === 'gain' && pr.goalKg > pr.kg * 1.3) return 'That is a very large change. Set a first step, then a new goal when you reach it.';
  return '';
}

/** Plan targets on a day, allowing for a diet break. */
export const targetsOn = (plan, date) => (plan.brk && date >= plan.brk.from && date <= plan.brk.to ? plan.brk.targets : plan.targets);

// ---------- Weekly review ----------
const weekOf = (weights, end, k) => {
  const v = [];
  for (let i = 0; i < 7; i++) { const w = Number(weights[addDays(end, -7 * k - i)]); if (w > 0) v.push(w); }
  return { n: v.length, avg: mean(v) };
};
/** What was eaten over the last `days` days. diary: { date: { kcal, p, fb } }. A day counts once at least 40% of the target is logged. */
export function intake(plan, diary, end, days = 7) {
  const got = [];
  for (let i = 0; i < days; i++) {
    const d = addDays(end, -i), x = diary[d], t = targetsOn(plan, d);
    if (x && x.kcal >= t.kcal * 0.4) got.push({ ...x, t });
  }
  return {
    n: got.length, kcal: mean(got.map(x => x.kcal)), target: mean(got.map(x => x.t.kcal)), p: mean(got.map(x => x.p)), fb: mean(got.map(x => x.fb || 0)),
    proteinDays: got.filter(x => x.p >= x.t.p - 10).length,
  };
}
const FILLING = 'To feel fuller on the same calories, build meals around vegetables and lean protein, then fruit, then potatoes, oats or other starches. Go lighter on oils, nuts and snacks, which are easy to overeat.';
const stepFor = kcal => (kcal >= 3000 ? [150, 200] : [100, 150]);

/**
 * Look back at the week and decide what to do next.
 * plan: { profile, targets, style, custom, rate, startedOn, changedOn, startKg, brk, breaks }
 * weights: { date: kg }, diary: { date: {kcal,p,fb} }, ratings: latest check-ins, newest first.
 * lifts: % change in estimated maxes over the last two weeks, or null when there isn't enough to compare.
 * Returns { status, title, lines[], next: null | { kind, targets, brk } , stats }.
 */
export function review(plan, weights, diary, end, ratings = [], lifts = null) {
  const pr = plan.profile, goal = pr.goal, t = plan.targets;
  const inDays = daysBetween(plan.startedOn, end) + 1, since = daysBetween(plan.changedOn || plan.startedOn, end) + 1;
  const weeksIn = Math.floor(inDays / 7), weeksSince = Math.floor(since / 7);
  const now = weekOf(weights, end, 0), ate = addDays(end, -1), eat = intake(plan, diary, ate); // today's food is still being logged
  const cycle = !!pr.cycle, wide = goal !== 'lose' || cycle ? 3 : 2;
  const stats = { weighIns: now.n, avgKg: now.avg, days: eat.n, kcal: eat.kcal, target: eat.target, p: eat.p, proteinDays: eat.proteinDays, fb: eat.fb, rate: null, keep: null };
  const lines = [];
  const out = (status, title, next = null) => ({ status, title, lines, next, stats });

  // Measured maintenance: what was eaten, corrected for how weight moved.
  const e14 = intake(plan, diary, ate, 14), w1 = weekOf(weights, end, 1);
  if (e14.n >= 10 && now.n >= 3 && w1.n >= 3 && inDays >= 21) stats.keep = Math.round((e14.kcal - ((now.avg - w1.avg) * KCAL_PER_KG) / 7) / 10) * 10;

  const change = (kcal, kind) => {
    const floor = limited(pr) ? 0 : floorFor(pr, plan.custom?.p ?? t.p);
    const to = Math.max(kcal, Math.min(floor, t.kcal));
    const targets = atLeast(split(to, pr, plan.style, plan.custom), Math.min(floor, t.kcal));
    return Math.abs(targets.kcal - t.kcal) < 40 ? null : { kind, targets };
  };
  const ease = () => {
    const keep = clamp(stats.keep || maintenance({ ...pr, kg: now.avg || pr.kg }), t.kcal + 200, t.kcal + 600);
    const p = t.p, f = t.f, c = r5((keep - p * 4 - f * 9) / 4);
    return { kind: 'break', targets: { p, c, f, kcal: p * 4 + c * 4 + f * 9 }, brk: { from: addDays(end, 1), to: addDays(end, 7) } };
  };

  if (plan.brk && end >= plan.brk.from && end <= plan.brk.to) {
    lines.push('You are on a planned week at maintenance. Weight can rise a little from food and water. That is normal and settles once you go back to your targets.');
    return out('break', 'Diet break this week');
  }
  if (inDays < 7) { lines.push('Log your food and weigh in at least three mornings this week. Your first review comes after seven days.'); return out('early', 'Your first week'); }
  if (limited(pr)) { lines.push('This plan stays at maintenance and is not adjusted automatically. Go over any change with your coach or health professional.'); return out('hold', 'Holding steady'); }

  if (now.n < 3) { lines.push(`You weighed in ${now.n === 1 ? 'once' : now.n ? 'twice' : 'on none of the days'} this week. Three or more mornings give an average you can trust, so your calories stay the same for now.`); return out('need-weight', 'More weigh-ins needed'); }

  const close = goal === 'lose' ? pr.goalKg && now.avg <= pr.goalKg : goal === 'gain' ? pr.goalKg && now.avg >= pr.goalKg : false;
  if (close) {
    // Work the deficit out from how fast weight came down over the last weeks, leaving out the first two (mostly water).
    const ago = [4, 3, 2].find(k => weeksIn - k >= 3 && weekOf(weights, end, k).n >= 3);
    const gapNow = ago ? ((weekOf(weights, end, ago).avg - now.avg) / ago) * (KCAL_PER_KG / 7) : null;
    const keep = goal === 'lose' ? (gapNow !== null ? t.kcal + gapNow : stats.keep || t.kcal + 300) : stats.keep || t.kcal - 200;
    const to = goal === 'lose' ? clamp(keep, t.kcal + 150, t.kcal + 500) : clamp(keep, t.kcal - 300, t.kcal - 100);
    lines.push('Your weekly average has reached your goal weight.', 'Next, hold it. Your calories move toward maintenance, and the next few reviews will fine-tune them.');
    if (goal === 'lose') lines.push('Expect the scale to rise a little in the first two weeks. That is food and water, not fat. Keep your steps and training the same, and add the extra calories from filling foods first.');
    const pm = { ...pr, goal: 'maintain' };
    return out('reached', 'You reached your goal', { kind: 'maintain', targets: split(to, pm, plan.style, plan.custom ? { ...plan.custom } : { p: t.p, share: 0.25 }) });
  }

  const offBy = eat.n ? eat.kcal - eat.target : null;
  const steadyLog = eat.n >= 5, onPlan = steadyLog && Math.abs(offBy) <= Math.max(150, eat.target * 0.07);

  // First review: weekly change means little (water, food volume), but the direction should be right.
  if (weeksIn < (wide === 3 ? 4 : 3) && (plan.changedOn || plan.startedOn) === plan.startedOn) {
    const moved = ((now.avg - plan.startKg) / plan.startKg) * 100;
    if (weeksIn === 1 && !cycle && onPlan && ((goal === 'lose' && moved > 0.3) || (goal === 'gain' && moved < -0.3))) {
      const d = Math.min(300, 0.2 * bmr(pr)) * (goal === 'lose' ? -1 : 1), n = change(t.kcal + d, 'reset');
      if (n) { lines.push(`You ate close to plan, but your weight moved ${goal === 'lose' ? 'up' : 'down'}. The starting estimate was probably off, so this is a bigger correction than usual.`); return out('reset', 'Resetting your starting point', n); }
    }
    lines.push(goal === 'maintain' && plan.after === 'lose' ? 'Weight often rises a little in the first weeks after a diet, from food and water. It is not fat, so don’t cut back. Keep your targets and your steps the same.' : goal === 'maintain' ? 'Your weight is settling in. Keep your targets the same for now.' : 'Early changes are mostly water and food volume, so they are not used to change your calories yet. Keep going as you are.');
    return out('settling', 'Too early to adjust');
  }
  const span = Math.min(wide, Math.max(weeksSince, 1) - 1, weeksIn - 2);
  const back = span >= 1 ? weekOf(weights, end, span) : { n: 0 };
  if (since < (wide === 3 ? 21 : 14) || span < 1) { lines.push('Your targets changed recently. They need a little longer before the trend is clear.'); return out('settling', 'Giving the change time'); }
  if (back.n < 3) { lines.push('An earlier week has too few weigh-ins to compare with. Keep weighing in and the next review can use both weeks.'); return out('need-weight', 'More weigh-ins needed'); }

  const rate = ((now.avg - back.avg) / back.avg / span) * 100; stats.rate = rate; stats.span = span;
  // Two poor check-ins in a row. Low energy is enough to ease off. Poor sleep counts once lifts are dropping too.
  const poor = k => ratings.length >= 2 && ratings.slice(0, 2).every(c => Number(c[k]) > 0 && Number(c[k]) <= 2);
  const weaker = lifts !== null && lifts <= -4, worn = poor('sleep') && weaker, tired = poor('energy') || worn;
  const hungry = Number(ratings[0]?.hunger) > 0 && Number(ratings[0].hunger) <= 2;
  const dietWeeks = Math.floor((daysBetween(plan.brk && plan.brk.to < end ? plan.brk.to : plan.startedOn, end) + 1) / 7);
  const [lo, hi] = stepFor(t.kcal);
  const gapKcal = (Math.abs(rate - plan.rate) / 100) * now.avg * (KCAL_PER_KG / 7), step = gapKcal >= hi ? hi : lo;
  const askLog = () => {
    if (!steadyLog) { lines.push(`Food was logged on ${eat.n} of 7 days. Log at least five, including a weekend day, so any change is based on what you really eat.`); return out('need-food', 'Log a fuller week first'); }
    lines.push(`You averaged ${Math.round(Math.abs(offBy))} kcal ${offBy > 0 ? 'over' : 'under'} your target. Getting closer to it comes before changing it. Check oils, sauces, drinks and weekend meals first.`);
    return out('consistency', 'Get closer to your target first');
  };

  if (goal === 'lose') {
    const loss = -rate, aim = -plan.rate;
    if (tired && loss > 0.2 && plan.brk && daysBetween(plan.brk.to, end) < 42) {
      lines.push(`${worn && !poor('energy') ? 'Your sleep is still poor and your lifts are still down' : 'Your energy is still low'} after a recent week at maintenance. Keep your targets where they are and talk to your coach before dieting further. If this comes with low mood, poor sleep, frequent illness, low sex drive or a missed period, see a doctor.`);
      return out('tired', 'Talk to your coach');
    }
    if (tired && loss > 0.2) {
      lines.push(`${worn && !poor('energy') ? 'You have slept poorly for two check-ins in a row and your lifts are dropping' : 'Your energy has been low for two check-ins in a row'} while losing weight. A week at maintenance can help. Tell your coach too, especially if sleep, mood, sex drive or your cycle has changed.`);
      return out('tired', 'Time to ease off', ease());
    }
    if (loss > Math.min(aim + 0.35, Math.max(1.2, aim + 0.25))) {
      if (offBy !== null && offBy < -Math.max(150, eat.target * 0.07)) { lines.push(`You are losing faster than planned and eating about ${Math.round(-offBy)} kcal under target. Eat up to your target to protect muscle and training.`); return out('consistency', 'Eat up to your target'); }
      lines.push('You are losing faster than planned. A little more food protects muscle and keeps training strong.');
      return out('fast', 'A bit more food', change(t.kcal + step, 'up'));
    }
    if (loss < Math.min(0.9, Math.max(0.2, aim * 0.65))) {
      if (!onPlan) return askLog();
      if (poor('hunger') && dietWeeks >= 4 && !(plan.brk && daysBetween(plan.brk.to, end) < 56)) { lines.push('You have been very hungry for two check-ins in a row, so cutting again is not the answer. A week at maintenance can bring hunger down before you carry on.', FILLING); return out('hungry', 'Take a diet break', ease()); }
      if (hungry) { lines.push('Weight is coming down slower than planned, but you are very hungry, so your calories stay where they are. Adding 1,500 to 2,000 steps a day is an easier way to pick up the pace.', FILLING); return out('hungry', 'No cut this week'); }
      if (loss < 0.1 && dietWeeks >= 8) { lines.push(`You have been dieting for ${dietWeeks} weeks and your weight has stalled. A week at maintenance often gets things moving, and is a better next step than cutting again.`); return out('stall', 'Take a diet break', ease()); }
      const n = change(t.kcal - step, 'down');
      if (!n) { lines.push('Your calories are already at the lowest level this app will set. Accept a slower rate, or add easy walking or cycling. Keep all cardio under half your lifting time.'); return out('floor', 'Keep calories where they are'); }
      lines.push('Your log is steady, but weight is coming down slower than planned. A small cut from carbs and fat should be enough.');
      return out('slow', 'A small cut', n);
    }
    lines.push('Your weight is coming down at the pace you chose. Change nothing.');
    if (hungry) lines.push(FILLING);
    if (poor('sleep') || weaker) lines.push(`${poor('sleep') ? 'Your sleep has been poor for two check-ins' : 'Your lifts have dropped over the last two weeks'}. Watch this, because it can be an early sign you are pushing too hard. Tell your coach if it continues.`);
    if (dietWeeks >= 8 && dietWeeks % 4 === 0 && pr.goalKg && weeksToGoal(now.avg, pr.goalKg, plan.rate) > 4) { lines.push(`You have been dieting for ${dietWeeks} weeks. You can take a week at maintenance now, then carry on.`); return out('on', 'Right on track', { ...ease(), optional: true }); }
    return out('on', 'Right on track');
  }
  if (goal === 'gain') {
    if (rate < plan.rate * 0.4) {
      if (!onPlan) return askLog();
      if (rate > 0 && lifts !== null && lifts >= 1) { lines.push('Weight is going up slowly, but your lifts are improving. That is what matters most, so your calories stay the same. They go up if your lifts stall.'); return out('on', 'Your lifts are climbing'); }
      lines.push(`Weight is going up slower than planned${lifts !== null ? ' and your lifts have levelled off' : ''}. A small increase should do it.`);
      return out('slow', 'A bit more food', change(t.kcal + lo, 'up'));
    }
    if (rate > plan.rate * 1.7 + 0.05) {
      if (offBy !== null && offBy > Math.max(150, eat.target * 0.07)) return askLog();
      lines.push('Weight is going up faster than planned, and the extra is more likely to be fat than muscle.');
      return out('fast', 'Slow the gain', change(t.kcal - step, 'down'));
    }
    lines.push('You are gaining at the pace you chose. Change nothing, and judge progress by your lifts as well.');
    return out('on', 'Right on track');
  }
  // After a diet, measure from the third week, once the water and food weight is back.
  // More than 2.5% above the finishing weight is real regain, so then measure from there.
  const back3 = plan.after === 'lose' && now.avg < plan.startKg * 1.025 ? weekOf(weights, addDays(plan.startedOn, 20), 0).avg : null, base = back3 || plan.startKg;
  const drift = ((now.avg - base) / base) * 100;
  if (Math.abs(drift) > 1 && Math.abs(rate) > 0.1 && Math.sign(drift) === Math.sign(rate)) {
    if (!onPlan) return askLog();
    lines.push(`Your average has drifted ${drift > 0 ? 'up' : 'down'} by ${Math.abs(drift).toFixed(1)}%${!back3 ? ' since you started' : ' since your weight settled'}.`);
    return out('drift', drift > 0 ? 'A small cut' : 'A bit more food', change(t.kcal + (drift > 0 ? -lo : lo), drift > 0 ? 'down' : 'up'));
  }
  lines.push('Your weight is holding steady. Change nothing.');
  return out('on', 'Holding steady');
}

export const fibreFor = kcal => Math.round((kcal / 1000) * 14);
/** Litres of fluid per day: about 1 L per 23 kg, on the height-adjusted weight. */
export const waterFor = pr => Math.round((refKg(pr) / 23) * 10) / 10;
