import type { BlockActivity, KeyWorkout } from '../data/blockData';
import { addDays, isRun, latestHalf, mondayOf } from './marathonForecast';

/**
 * Current form over 1 km to the half marathon. The anchor is his latest maximal
 * effort (a half at race effort, or a session titled as a test or a race), stretched
 * to the other distances by Riegel. Between races it moves with easy-run
 * efficiency: metres covered per heartbeat now against the weeks before the anchor.
 *
 * Threshold and interval sessions are left out on purpose. The plan prescribes their
 * pace, so they say what he was told to run, not what he could.
 */

const HM_KM = 21.0975;
const RIEGEL_EXP = 1.06;
const stretch = (sec: number, fromKm: number, toKm: number) => sec * Math.pow(toKm / fromKm, RIEGEL_EXP);

export const FORM_DISTANCES = [
  { label: '1 km', km: 1 },
  { label: '5 km', km: 5 },
  { label: '10 km', km: 10 },
  { label: 'Polmaraton', km: HM_KM },
];

/**
 * Share of an efficiency change carried into race time. An assumption: heart rate at
 * easy pace swings more than race fitness (heat, sleep, illness), so half, and capped.
 */
const EFFICIENCY_SHARE = 0.5;
const MAX_EFFICIENCY_CHANGE = 0.08;
const BASELINE_DAYS = 42;
const RECENT_DAYS = 14;
const MIN_RUNS = 3;

/** Titles that mark a maximal effort. */
export const TEST_RE = /(^|[^\p{L}])(test|tekma|race|time trial|TT|parkrun)(?!\p{L})/iu;
const TEST_MIN_KM = 4.5;

// ─── easy-run efficiency ───────────────────────────────────────────────────────

/**
 * Easy runs are picked by pace and title, never by heart rate: a heart-rate cap would
 * drop exactly the days on which form is poor.
 */
const NOT_EASY_RE = /(\d+\s*x\s*\d|\d+\s*-\s*\d+\s*-\s*\d+|tempo|interval|prag|progress|hill|MP\b)/i;
const isEasy = (a: BlockActivity) => {
  const pace = a.sec / a.km;
  return isRun(a) && a.hr != null && a.km >= 6 && pace > 300 && pace < 390
    && a.elev / a.km <= 15 && !NOT_EASY_RE.test(a.name) && !TEST_RE.test(a.name);
};

/** Heart rate at which the efficiency is quoted as a pace. */
export const REFERENCE_HR = 150;

export interface Efficiency {
  runs: number;
  /** Metres per heartbeat. */
  metresPerBeat: number;
  /** The same as a pace at REFERENCE_HR, s/km. */
  pace: number;
}

export function efficiency(activities: BlockActivity[], from: string, to: string): Efficiency | null {
  const runs = activities.filter(a => a.date >= from && a.date <= to && isEasy(a));
  if (!runs.length) return null;
  const metres = runs.reduce((s, a) => s + a.km * 1000, 0);
  const beats = runs.reduce((s, a) => s + (a.hr as number) * a.sec / 60, 0);
  const metresPerBeat = metres / beats;
  return { runs: runs.length, metresPerBeat, pace: 60000 / (metresPerBeat * REFERENCE_HR) };
}

export interface EfficiencyWeek extends Efficiency { monday: string }

/** Efficiency per week, weeks without an easy run left out, oldest first. */
export function weeklyEfficiency(activities: BlockActivity[], from: string, asOf: string): EfficiencyWeek[] {
  const out: EfficiencyWeek[] = [];
  for (let monday = mondayOf(from); monday <= asOf; monday = addDays(monday, 7)) {
    const e = efficiency(activities, monday, addDays(monday, 6));
    if (e) out.push({ monday, ...e });
  }
  return out;
}

// ─── form ──────────────────────────────────────────────────────────────────────

export interface CurrentForm {
  anchor: { date: string; name: string; km: number; sec: number };
  baseline: Efficiency | null;
  recent: Efficiency | null;
  /** Race-time change since the anchor, as a share. Positive = slower. Null = too few runs to tell. */
  change: number | null;
  times: { label: string; km: number; sec: number }[];
}

export function currentForm(activities: BlockActivity[], keyWorkouts: KeyWorkout[], asOf: string): CurrentForm | null {
  const half = latestHalf(activities, asOf);
  const test = keyWorkouts
    .filter(w => w.date <= asOf && w.continuous && w.workKm >= TEST_MIN_KM && TEST_RE.test(w.name))
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const anchor = test && (!half || test.date > half.date)
    ? { date: test.date, name: test.name, km: test.workKm, sec: test.workSec }
    : half ? { date: half.date, name: half.name, km: HM_KM, sec: half.sec } : null;
  if (!anchor) return null;

  const baseline = efficiency(activities, addDays(anchor.date, -BASELINE_DAYS), addDays(anchor.date, -1));
  const recentFrom = [addDays(asOf, 1 - RECENT_DAYS), addDays(anchor.date, 1)].sort()[1];
  const recent = efficiency(activities, recentFrom, asOf);
  let change: number | null = null;
  if (baseline && recent && baseline.runs >= MIN_RUNS && recent.runs >= MIN_RUNS) {
    const raw = baseline.metresPerBeat / recent.metresPerBeat - 1;
    change = Math.max(-MAX_EFFICIENCY_CHANGE, Math.min(MAX_EFFICIENCY_CHANGE, raw)) * EFFICIENCY_SHARE;
  }
  return {
    anchor, baseline, recent, change,
    times: FORM_DISTANCES.map(d => ({ ...d, sec: stretch(anchor.sec, anchor.km, d.km) * (1 + (change ?? 0)) })),
  };
}
