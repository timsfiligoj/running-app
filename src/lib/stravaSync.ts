import { extractStravaActivityId, type StravaActivityItem } from './strava';
import {
  type ActivityType,
  type ProgressData,
  type RunType,
  type TrainingPlan,
  type WorkoutProgress,
  dayKey,
  defaultsFromPlannedType,
  getDateForDay,
  plannedSessions,
  toISODateLocal,
} from '../types';

/**
 * First day the automatic import covers. Everything before it was logged by hand,
 * and a backfill is what once filled the app with duplicates.
 */
export const AUTO_SYNC_START = '2026-12-15';

/** A treadmill run is a plain Run on Strava; VirtualRun is Zwift and the like. */
const RUN_TYPES = new Set(['Run', 'TrailRun', 'VirtualRun']);
const STRENGTH_TYPES = new Set(['WeightTraining']);

/** Runs short in both distance and time are warm-ups and watch slips, not sessions. */
const MIN_RUN_KM = 1;
const MIN_RUN_SECONDS = 600;

/**
 * How far a hand-logged run may be off and still be the same one. Distance is loose
 * because a treadmill and a watch rarely agree; a matching time is enough on its own.
 */
const SAME_DISTANCE_TOLERANCE = 0.25;
const SAME_DURATION_TOLERANCE = 0.1;

const isClose = (a: number, b: number, tolerance: number) => Math.abs(a - b) <= b * tolerance;

/** What POST /strava-import takes: a slot, and what Strava knows about the session. */
export interface StravaImport {
  plan_id: string;
  id: string;
  session_index: number;
  activity_type: ActivityType;
  run_type: RunType | null;
  actual_workout: string | null;
  distance_km: number | null;
  duration_seconds: number | null;
  elevation_meters: number | null;
  avg_heart_rate: number | null;
  strava_url: string;
  strava_activity_id: string;
}

function importKind(a: StravaActivityItem): 'run' | 'strength' | null {
  if (STRENGTH_TYPES.has(a.type)) return 'strength';
  if (!RUN_TYPES.has(a.type)) return null;
  // Either one is enough: a treadmill run without a foot pod has no distance.
  return a.distanceKm >= MIN_RUN_KM || a.durationSeconds >= MIN_RUN_SECONDS ? 'run' : null;
}

/** Strava's own label for the run, if the athlete set one. */
const runTypeFromStrava = (code: number | null | undefined): RunType | null =>
  code === 1 ? 'race' : code === 2 ? 'long' : null;

/** Local calendar day the activity started on. */
const activityDate = (a: StravaActivityItem) => (a.localDate ?? a.date).slice(0, 10);

/**
 * Every activity already attached to a session. Links pasted by hand carry the id
 * only in the URL, so both places have to be read.
 */
function attachedIds(progressByPlan: Record<string, ProgressData>): Set<string> {
  const ids = new Set<string>();
  for (const progress of Object.values(progressByPlan)) {
    for (const s of Object.values(progress).flat()) {
      if (s.stravaActivityId) ids.add(s.stravaActivityId);
      const fromUrl = s.stravaUrl ? extractStravaActivityId(s.stravaUrl) : null;
      if (fromUrl) ids.add(fromUrl);
    }
  }
  return ids;
}

/**
 * Decides where each new Strava run and strength session goes. Per activity, in order:
 * a session of that kind ticked by hand without a link, the planned session of that
 * kind not done yet, a blank session just added, or a new session added to the day.
 */
export function planStravaImports(
  activities: StravaActivityItem[],
  progressByPlan: Record<string, ProgressData>,
  plans: TrainingPlan[],
  from: string = AUTO_SYNC_START,
): StravaImport[] {
  const attached = attachedIds(progressByPlan);

  const dayByDate = new Map<string, { plan: TrainingPlan; weekNum: number; dayIndex: number }>();
  for (const plan of plans) {
    for (const week of plan.weeks) {
      week.days.forEach((_, dayIndex) => {
        const date = toISODateLocal(getDateForDay(week.startDate, dayIndex));
        // Plans come current first, so on a shared day the current one wins.
        if (!dayByDate.has(date)) dayByDate.set(date, { plan, weekNum: week.week, dayIndex });
      });
    }
  }

  // Longest first, so the main run takes the planned slot ahead of its warm-up.
  const fresh = activities
    .filter(a => activityDate(a) >= from && !attached.has(a.id) && importKind(a))
    .sort((a, b) =>
      activityDate(a).localeCompare(activityDate(b))
      || b.distanceKm - a.distanceKm
      || b.durationSeconds - a.durationSeconds);

  // Sessions as they will stand once the imports before this one are in.
  const sessionsByDay = new Map<string, WorkoutProgress[]>();
  const imports: StravaImport[] = [];

  for (const a of fresh) {
    if (attached.has(a.id)) continue;
    const target = dayByDate.get(activityDate(a));
    const kind = importKind(a);
    if (!target || !kind) continue;

    const { plan, weekNum, dayIndex } = target;
    const id = dayKey(weekNum, dayIndex);
    const mapKey = `${plan.id}/${id}`;
    const sessions = sessionsByDay.get(mapKey) ?? [...(progressByPlan[plan.id]?.[id] ?? [])];
    const day = plan.weeks.find(w => w.week === weekNum)!.days[dayIndex];
    const planned = plannedSessions(day);

    const kindOf = (s: WorkoutProgress) =>
      s.activityType ?? (planned[s.sessionIndex] && defaultsFromPlannedType(planned[s.sessionIndex].type).activityType);
    const open = sessions.filter(s =>
      !s.removed && !s.skipped && !s.stravaUrl && !s.stravaActivityId && kindOf(s) === kind);
    const sameRun = (s: WorkoutProgress) =>
      !s.distanceKm || !a.distanceKm
      || isClose(s.distanceKm, a.distanceKm, SAME_DISTANCE_TOLERANCE)
      || (!!s.durationSeconds && isClose(s.durationSeconds, a.durationSeconds, SAME_DURATION_TOLERANCE));

    const ticked = open.find(s => s.completed && sameRun(s));
    const untouched = planned.findIndex((p, i) =>
      defaultsFromPlannedType(p.type).activityType === kind && !sessions.some(s => s.sessionIndex === i));
    const pending = open
      .filter(s => !s.completed)
      .map(s => s.sessionIndex)
      .concat(untouched >= 0 ? [untouched] : [])
      .sort((x, y) => x - y)[0];

    // An activity just added with the button and not filled in yet.
    const blank = sessions.find(s =>
      s.activityType === 'other' && !s.completed && !s.skipped && !s.removed && !s.stravaUrl
      && !s.actualWorkout && !s.comment && !s.distanceKm && !s.durationSeconds);

    const sessionIndex = ticked?.sessionIndex ?? pending ?? blank?.sessionIndex ?? nextSessionIndex(planned, sessions);
    const existing = sessions.find(s => s.sessionIndex === sessionIndex);
    const plan0 = planned[sessionIndex];
    const defaults = plan0 ? defaultsFromPlannedType(plan0.type) : null;
    const inPlan = defaults?.activityType === kind;

    const row: StravaImport = {
      plan_id: plan.id,
      id,
      session_index: sessionIndex,
      activity_type: kind,
      run_type: kind === 'run'
        ? (inPlan ? defaults?.runType : runTypeFromStrava(a.workoutTypeCode)) ?? null
        : null,
      // A session outside the plan has no text to show unless the athlete wrote one (which the
      // Worker keeps), so it gets Strava's title.
      actual_workout: inPlan ? null : a.name || null,
      distance_km: kind === 'run' && a.distanceKm ? a.distanceKm : null,
      duration_seconds: a.durationSeconds || null,
      elevation_meters: kind === 'run' ? a.elevationMeters : null,
      avg_heart_rate: a.avgHeartRate,
      strava_url: `https://www.strava.com/activities/${a.id}`,
      strava_activity_id: a.id,
    };
    imports.push(row);
    attached.add(a.id);

    sessionsByDay.set(mapKey, [
      ...sessions.filter(s => s.sessionIndex !== sessionIndex),
      { ...existing, sessionIndex, completed: true, activityType: kind, stravaUrl: row.strava_url, stravaActivityId: a.id },
    ]);
  }
  return imports;
}

/** Index for a session added to a day: past the planned ones, so it takes no planned slot. */
export function nextSessionIndex(planned: { type: string }[], sessions: WorkoutProgress[]): number {
  const lastPlanned = planned.reduce((last, p, i) => (p.type !== 'rest' ? i : last), -1);
  return Math.max(lastPlanned, ...sessions.map(s => s.sessionIndex)) + 1;
}
