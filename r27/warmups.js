// Warm-up sets the app adds when the coach hasn't written any. The coach site uses an exact copy of this file.
// Only the first lift for a body area needs them; after that the muscles and joints are ready.
const AREA = {
  Chest: 'push', 'Front delts': 'push', Triceps: 'push', Lats: 'pull', 'Upper back': 'pull', Traps: 'pull', 'Rear delts': 'pull', Biceps: 'pull',
  Quads: 'legs', Adductors: 'legs', Hamstrings: 'hinge', Glutes: 'hinge', 'Lower back': 'hinge', 'Side delts': 'side', Calves: 'calves', Forearms: 'pull',
};
export const RAMP = { 1: [[60, 8]], 2: [[50, 8], [70, 5]], 3: [[45, 8], [65, 5], [85, 3]] };
const sets = n => RAMP[n].map(([pct, reps]) => ({ pct, reps }));
const topReps = r => Math.max(0, ...(String(r ?? '').match(/\d+/g) || []).map(Number));

/** One list of warm-up sets per item, in order. muscleOf(id) names the main muscle, or nothing when it isn't known. */
export function warmupPlan(items, muscleOf = () => '') {
  const ready = new Set();
  const areaOf = it => { const m = muscleOf(it.id); return AREA[m] || m || (it.kind === 'compound' ? `lift-${it.id}` : ''); };
  return items.map((it, i) => {
    const track = it.track || 'load', area = areaOf(it);
    if (it.isRehab || it.rehab || track !== 'load') return [];
    const first = area && !ready.has(area), own = Array.isArray(it.warmup) ? it.warmup : [];
    const lift = it.kind === 'compound' || it.kind === 'isolation';
    if (area && lift) ready.add(area);
    if (own.length) return own;
    if (it.noWarm || !first || !lift) return [];
    // A light opener before the main lift for the same area needs only one.
    const opener = items.slice(i + 1).some(x => x.warmup?.length && areaOf(x) === area);
    if (it.kind === 'isolation' && (area === 'side' || area === 'calves')) return []; // light, high-rep lifts are their own warm-up
    if (it.kind === 'isolation' || opener) return sets(1);
    return sets(topReps(it.reps) <= 6 ? 3 : 2);
  });
}
export const warmText = list => list.map(w => `${w.pct}% × ${w.reps}`).join(', ');
