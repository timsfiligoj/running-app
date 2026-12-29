import type { BlockActivity } from '../data/blockData';
import type { TrainingPlan } from '../types';

/**
 * Bratislava marathon forecast. Two independent signals, averaged:
 *
 *  - Training (Tanda 2011): marathon pace from mean weekly km and mean training
 *    pace over the eight weeks before the race. It sees volume, which is his
 *    binding constraint, but not how long his long runs were.
 *  - Speed: his latest half marathon times his own HM-to-marathon ratio, from the
 *    two marathons he has run (3:47 and 3:54 off a ~1:45 half).
 *
 * The training signal then pays a penalty for long runs short of 30 km, because
 * Tanda's runners did marathon long runs and he has not run past 25 km in 2026.
 *
 * Weeks already run count as measured; weeks still ahead count from the plan,
 * scaled by how much of the plan he has actually been running. The week in progress
 * is what he has run plus the plan of the days still left, so a skipped run is gone.
 */

export const MARATHON_KM = 42.195;
export const MARATHON_DATE = '2027-04-11';
const DAY = 86400000;

/** Tanda (2011): marathon pace in s/km from weekly km K and mean training pace P (s/km). */
export const tandaPace = (kmPerWeek: number, paceSec: number) =>
  17.1 + 140 * Math.exp(-0.0053 * kmPerWeek) + 0.55 * paceSec;

/**
 * His own half-to-marathon ratio: 3:47 off a ~1:45 half is 2.16, 3:54 is 2.23.
 * The mean of the two, not the better one: he asked for realism over comfort, and
 * two data points do not justify picking the flattering one.
 */
export const PERSONAL_RATIO = 2.195;
/** Riegel's 1.06 exponent, for the speed ceiling: 2^1.06. */
export const RIEGEL_RATIO = Math.pow(2, 1.06);

/** Longest run in the window from which no long-run penalty applies. */
export const LONG_RUN_FULL_KM = 30;
/**
 * An estimate, not a measurement: a minute per km the longest run falls short
 * of 30 km, at most ten. A 25 km longest run costs five minutes — roughly what a
 * fade over the last 10 km costs at his level.
 */
export const LONG_RUN_PENALTY_PER_KM = 60;
const LONG_RUN_MAX_SHORT_KM = 10;

/**
 * Share of planned weekly km he actually runs, measured over the latest finished
 * plan weeks — since Lan was born that has been well under 100 %. Race weeks are
 * left out (the race inflates them). The default only applies with no history.
 */
export const DEFAULT_COMPLIANCE = 0.85;
const COMPLIANCE_WEEKS = 6;
const MIN_WEEKS_FOR_COMPLIANCE = 3;

/**
 * Training pace assumed for weeks not yet run. Until the marathon block has four
 * weeks behind it, his LJ block (a full 4-month block) without races; then the
 * marathon block itself. Recent weeks are no proxy: they hold two races, then a
 * base of easy running only.
 */
const PACE_PRIOR = { from: '2026-06-01', to: '2026-10-17' };
export const MARATHON_BLOCK_START = '2026-12-28';
const MIN_DAYS_FOR_BLOCK_PACE = 28;

/** Official times override Strava's moving time, which drops cramp stops. */
const OFFICIAL_HM: Record<string, { sec: number; name: string }> = {
  '18076519859': { sec: 5613, name: 'Istrski polmaraton' },
  '20630918025': { sec: 5391, name: 'Ljubljanski polmaraton' },
  '21163741870': { sec: 5379, name: 'Palmanova HM' },
};
/** A half counts as a race effort when run under 4:30 per GPS km. */
const HM_MIN_KM = 20.9;
const HM_MAX_KM = 21.8;
const HM_MAX_PACE = 270;

const RUN_TYPES = new Set(['Run', 'VirtualRun', 'TrailRun']);
export const isRun = (a: BlockActivity) => RUN_TYPES.has(a.type);

// ─── dates ─────────────────────────────────────────────────────────────────────

const ms = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => iso(ms(d) + n * DAY);
export function mondayOf(d: string): string {
  const day = (new Date(ms(d)).getUTCDay() + 6) % 7;
  return addDays(d, -day);
}

// ─── plan ──────────────────────────────────────────────────────────────────────

export interface PlannedWeek {
  monday: string;
  /** Race weeks are kept out of the compliance measure. */
  raceWeek: boolean;
  planName: string;
  week: number;
  /** Planned km from the week's "~N km" focus note; 0 when the week has no running. */
  km: number;
  /** Longest single run the plan asks for that week. */
  longestKm: number;
  /** Planned km of each day, Monday first; they add up to `km`. */
  dayKm: number[];
}

const kmNumbers = (text: string) =>
  [...text.matchAll(/(\d+(?:[.,]\d+)?)\s*km\b/g)].map(m => parseFloat(m[1].replace(',', '.')));

export function plannedWeeks(plans: TrainingPlan[]): PlannedWeek[] {
  return plans.flatMap(plan => plan.weeks.map(w => {
    const focusKm = w.focus.match(/~\s*(\d+)\s*km/);
    const km = focusKm ? parseInt(focusKm[1], 10) : 0;
    const stated = w.days.map(d => Math.max(0, ...kmNumbers(d.workout)));
    // Sessions with a warm-up ("Ogrevanje 3 km … iztek") do not state their total;
    // they share what the week's km leave after the days that do.
    const open = w.days.map((d, i) => stated[i] > 0 && /ogrevanje/i.test(d.workout));
    const openCount = open.filter(Boolean).length;
    const rest = km - stated.reduce((s, v, i) => s + (open[i] ? 0 : v), 0);
    const raw = stated.map((v, i) => (open[i] ? Math.max(v, rest / openCount) : v));
    const rawSum = raw.reduce((s, v) => s + v, 0);
    return {
      monday: mondayOf(w.startDate),
      raceWeek: w.days.some(d => d.type === 'race'),
      planName: plan.name,
      week: w.week,
      km,
      longestKm: Math.max(0, ...stated),
      dayKm: raw.map(v => (rawSum > 0 ? v * km / rawSum : 0)),
    };
  }));
}

// ─── measured ──────────────────────────────────────────────────────────────────

interface Span { km: number; sec: number; longestKm: number; runs: number }

const isRaceEffortHalf = (a: BlockActivity) =>
  isRun(a) && a.km >= HM_MIN_KM && a.km <= HM_MAX_KM && (!!OFFICIAL_HM[a.id] || a.sec / a.km <= HM_MAX_PACE);

function measure(activities: BlockActivity[], from: string, to: string, skipRaces = false): Span {
  const runs = activities.filter(a =>
    isRun(a) && a.date >= from && a.date <= to && !(skipRaces && isRaceEffortHalf(a)));
  return {
    km: runs.reduce((s, a) => s + a.km, 0),
    sec: runs.reduce((s, a) => s + a.sec, 0),
    longestKm: runs.reduce((m, a) => Math.max(m, a.km), 0),
    runs: runs.length,
  };
}

export interface HmEvidence { date: string; name: string; sec: number; official: boolean }

/** The latest half run at race effort, at its official time where known. */
export function latestHalf(activities: BlockActivity[], asOf: string): HmEvidence | null {
  const halves = activities
    .filter(a => a.date <= asOf && isRaceEffortHalf(a))
    .sort((a, b) => b.date.localeCompare(a.date));
  const h = halves[0];
  if (!h) return null;
  const off = OFFICIAL_HM[h.id];
  return { date: h.date, name: off?.name ?? h.name, sec: off?.sec ?? h.sec, official: !!off };
}

export function longRunPenalty(longestKm: number): number {
  const short = Math.min(LONG_RUN_MAX_SHORT_KM, Math.max(0, LONG_RUN_FULL_KM - longestKm));
  return short * LONG_RUN_PENALTY_PER_KM;
}

// ─── forecast ──────────────────────────────────────────────────────────────────

export type WeekSource = 'izmerjeno' | 'v teku' | 'plan';

export interface WindowWeek {
  monday: string;
  planned: PlannedWeek | null;
  source: WeekSource;
  actualKm: number;
  /** Km this week counts with in the forecast. */
  km: number;
  /** One of the eight weeks the race-day forecast is built on. */
  counts: boolean;
  longestKm: number;
}

export interface Estimate {
  /** Mean weekly km over the eight weeks. */
  kmPerWeek: number;
  /** Mean training pace, s/km. */
  pace: number;
  longestKm: number;
  /** Tanda's marathon time from volume and pace. */
  training: number;
  longRunPenalty: number;
  /** Latest half times the personal ratio. */
  speed: number;
  time: number;
}

function combine(kmPerWeek: number, pace: number, longestKm: number, hmSec: number): Estimate {
  const training = tandaPace(kmPerWeek, pace) * MARATHON_KM;
  const penalty = longRunPenalty(longestKm);
  const speed = hmSec * PERSONAL_RATIO;
  return {
    kmPerWeek, pace, longestKm, training, longRunPenalty: penalty, speed,
    time: (training + penalty + speed) / 2,
  };
}

export interface Scenario {
  key: 'optimistic' | 'realistic' | 'conservative';
  label: string;
  note: string;
  compliance: number;
  estimate: Estimate;
  weeks: WindowWeek[];
}

export interface MarathonForecast {
  /** Every week of the marathon block before race week, at the realistic share. */
  blockWeeks: WindowWeek[];
  asOf: string;
  daysToRace: number;
  hm: HmEvidence;
  /** What a marathon would cost if it were run this weekend, from the last eight weeks. */
  today: Estimate;
  scenarios: Scenario[];
  realistic: Scenario;
  /** Share of planned km he actually ran in the latest finished plan weeks. */
  compliance: number;
  complianceWeeks: number;
  complianceMeasured: boolean;
  /** Km run in those weeks, each week counted up to its plan. */
  complianceRunKm: number;
  compliancePlannedKm: number;
  /** Pace assumed for weeks not yet run, and where it comes from. */
  futurePace: number;
  futurePaceSource: string;
  /** What his half allows if endurance were no limit (Riegel 1.06). */
  speedCeiling: number;
  /** Longest run of the last twelve months. */
  longestLastYear: number;
}

const FALLBACK_HM: HmEvidence = { date: '2026-11-29', name: 'Palmanova HM', sec: 5379, official: true };

/**
 * `plans` are the plans whose weeks fill the race window; `history` are earlier
 * plans that only count toward measuring how much of a plan he runs.
 */
export function forecastMarathon(
  activities: BlockActivity[],
  plans: TrainingPlan[],
  asOf: string,
  history: TrainingPlan[] = [],
  raceDate: string = MARATHON_DATE,
): MarathonForecast {
  const planWeeks = plannedWeeks(plans);
  const allPlanWeeks = [...plannedWeeks(history), ...planWeeks];
  const planByMonday = new Map(planWeeks.map(w => [w.monday, w]));
  const hm = latestHalf(activities, asOf) ?? FALLBACK_HM;

  // Today: the last eight weeks, as run.
  const recent = measure(activities, addDays(asOf, -55), asOf);
  const paceNow = recent.km > 0 ? recent.sec / recent.km : 310;
  const today = combine(recent.km / 8, paceNow, recent.longestKm, hm.sec);

  // On its Sunday a week is over only once that day's run is in.
  const ranToday = measure(activities, asOf, asOf).runs > 0;
  const isOver = (monday: string) => {
    const sunday = addDays(monday, 6);
    return sunday < asOf || (sunday === asOf && ranToday);
  };

  // How much of the plan he has run, over the latest plan weeks that are over. A week
  // over its plan counts as the plan: extra km in an easy week do not make up for a
  // missed one, nor promise more than 100 % of a 74 km week.
  const done = allPlanWeeks
    .filter(w => w.km > 0 && !w.raceWeek && isOver(w.monday))
    .sort((a, b) => a.monday.localeCompare(b.monday))
    .slice(-COMPLIANCE_WEEKS);
  const doneKm = done.reduce((s, w) => s + Math.min(w.km, measure(activities, w.monday, addDays(w.monday, 6)).km), 0);
  const plannedKm = done.reduce((s, w) => s + w.km, 0);
  const complianceMeasured = done.length >= MIN_WEEKS_FOR_COMPLIANCE && plannedKm > 0;
  const compliance = complianceMeasured
    ? Math.max(0.6, doneKm / plannedKm)
    : DEFAULT_COMPLIANCE;

  const blockDays = Math.round((ms(asOf) - ms(MARATHON_BLOCK_START)) / DAY);
  const blockSpan = blockDays >= MIN_DAYS_FOR_BLOCK_PACE
    ? measure(activities, MARATHON_BLOCK_START, asOf, true) : null;
  const priorSpan = measure(activities, PACE_PRIOR.from, PACE_PRIOR.to, true);
  const futurePace = blockSpan && blockSpan.km > 0 ? blockSpan.sec / blockSpan.km
    : priorSpan.km > 0 ? priorSpan.sec / priorSpan.km : paceNow;
  const futurePaceSource = blockSpan ? 'maratonski blok do zdaj, brez tekem' : 'LJ blok (jun–okt), brez tekem';

  // The eight full weeks before race week.
  const raceMonday = mondayOf(raceDate);
  const mondays = Array.from({ length: 8 }, (_, i) => addDays(raceMonday, -56 + i * 7));

  const projectWeek = (monday: string, c: number, longCap: number): WindowWeek & { sec: number } => {
    const sunday = addDays(monday, 6);
    const planned = planByMonday.get(monday) ?? null;
    const act = measure(activities, monday, sunday < asOf ? sunday : asOf);
    const base = { monday, planned, actualKm: act.km, counts: mondays.includes(monday) };
    if (isOver(monday)) {
      return { ...base, source: 'izmerjeno', km: act.km, sec: act.sec, longestKm: act.longestKm };
    }
    // Long runs shrink with the rest of the plan: a missed week is often a cut long run.
    const longOf = (km: number) => Math.min(km * c, longCap);
    if (monday > asOf) {
      const km = (planned?.km ?? 0) * c;
      return { ...base, source: 'plan', km, sec: km * futurePace, longestKm: longOf(planned?.longestKm ?? 0) };
    }
    const left = (planned?.dayKm ?? []).filter((_, i) => {
      const day = addDays(monday, i);
      return day > asOf || (day === asOf && !ranToday);
    });
    const leftKm = left.reduce((s, km) => s + km, 0) * c;
    return {
      ...base,
      source: 'v teku',
      km: act.km + leftKm,
      sec: act.sec + leftKm * futurePace,
      longestKm: Math.max(act.longestKm, longOf(Math.max(0, ...left))),
    };
  };

  const project = (c: number, longCap: number): { weeks: WindowWeek[]; estimate: Estimate } => {
    const weeks = mondays.map(monday => projectWeek(monday, c, longCap));
    const km = weeks.reduce((s, w) => s + w.km, 0);
    const sec = weeks.reduce((s, w) => s + w.sec, 0);
    const longest = Math.max(...weeks.map(w => w.longestKm));
    return { weeks, estimate: combine(km / 8, km > 0 ? sec / km : futurePace, longest, hm.sec) };
  };

  const mk = (key: Scenario['key'], label: string, note: string, c: number, cap = Infinity): Scenario => ({
    key, label, note, compliance: c, ...project(c, cap),
  });
  const conservativeC = Math.max(0.6, compliance - 0.15);
  const scenarios: Scenario[] = [
    mk('optimistic', 'Optimistično', 'Od tu naprej odtečeš ves plan: vse kilometre in vse dolge teke.', 1),
    mk('realistic', 'Realistično',
      complianceMeasured
        ? `Odtečeš toliko plana kot v zadnjih ${done.length} tednih plana: ${Math.round(compliance * 100)} % kilometrov in dolgih tekov.`
        : `${Math.round(compliance * 100)} % planiranih kilometrov in dolgih tekov.`,
      compliance),
    mk('conservative', 'Konservativno',
      `${Math.round(conservativeC * 100)} % kilometrov in dolgih tekov, nobeden daljši od 28 km.`,
      conservativeC, 28),
  ];

  return {
    asOf,
    blockWeeks: planWeeks
      .filter(w => w.monday >= MARATHON_BLOCK_START && w.monday < raceMonday)
      .map(w => projectWeek(w.monday, compliance, Infinity)),
    daysToRace: Math.round((ms(raceDate) - ms(asOf)) / DAY),
    hm,
    today,
    scenarios,
    realistic: scenarios[1],
    compliance,
    complianceWeeks: done.length,
    complianceMeasured,
    complianceRunKm: doneKm,
    compliancePlannedKm: plannedKm,
    futurePace,
    futurePaceSource,
    speedCeiling: hm.sec * RIEGEL_RATIO,
    longestLastYear: measure(activities, addDays(asOf, -365), asOf).longestKm,
  };
}
