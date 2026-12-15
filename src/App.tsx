import { useState, useEffect, useCallback, useRef } from 'react';
import { trainingPlans } from './data/trainingPlans';
import {
  ProgressData,
  WorkoutProgress,
  dayKey,
  plannedSessions,
  sessionsByPlanned,
  getDateForDay,
  toISODateLocal,
} from './types';
import { Header } from './components/Header';
import { ProgressBar } from './components/ProgressBar';
import { WeekAccordion } from './components/WeekAccordion';
import { FormAnalysis } from './components/FormAnalysis';
import { api, type ApiResult } from './lib/api';
import { fetchStravaActivities } from './lib/strava';
import { AUTO_SYNC_START, nextSessionIndex, planStravaImports, type StravaImport } from './lib/stravaSync';

interface DbRow {
  id: string;
  plan_id?: string;
  session_index?: number;
  completed: boolean;
  skipped?: boolean;
  actual_workout: string;
  activity_type?: string;
  run_type?: string;
  distance_km?: number;
  duration_seconds?: number;
  elevation_meters?: number;
  avg_heart_rate?: number;
  comment?: string;
  strava_url?: string;
  // Stored as text so 64-bit Strava ids survive JSON.
  strava_activity_id?: string | null;
  removed?: boolean;
  moved_from?: string | null;
}

const ACTIVE_PLAN_KEY = 'activePlanId';

/** Returning to the tab more often than this does not ask Strava again. */
const STRAVA_SYNC_INTERVAL_MS = 60_000;
/** How far back a sync looks, so the request stays one page however long the season. */
const STRAVA_SYNC_DAYS = 60;

/** The day before a YYYY-MM-DD date. */
const dayBefore = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);

const describeImport = (i: StravaImport) =>
  i.activity_type === 'strength'
    ? 'moč'
    : i.distance_km ? `tek ${i.distance_km.toFixed(1).replace('.', ',')} km` : 'tek';

type View = 'plan' | 'form';

/** The form-analysis page is addressable as #forma so it can be bookmarked. */
function viewFromHash(): View {
  if (typeof window === 'undefined') return 'plan';
  return window.location.hash.replace('#', '') === 'forma' ? 'form' : 'plan';
}
const DEFAULT_PLAN_ID = trainingPlans[0].id;

function App() {
  const [activePlanId, setActivePlanId] = useState<string>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(ACTIVE_PLAN_KEY) : null;
    if (saved && trainingPlans.some(p => p.id === saved)) return saved;
    return DEFAULT_PLAN_ID;
  });
  const [view, setView] = useState<View>(viewFromHash);
  const [progressByPlan, setProgressByPlan] = useState<Record<string, ProgressData>>({});
  const [phasesByPlan, setPhasesByPlan] = useState<Record<string, Record<number, string>>>({});
  const [focusByPlan, setFocusByPlan] = useState<Record<string, Record<number, string>>>({});
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stravaNote, setStravaNote] = useState<{ text: string; isError: boolean } | null>(null);
  const lastStravaSync = useRef(0);
  const stravaRunning = useRef(false);
  const [stravaBusy, setStravaBusy] = useState(false);
  const [stravaCheckedAt, setStravaCheckedAt] = useState<Date | null>(null);
  // Saves in flight, and a count of all saves so far: a load that overlaps one is stale.
  const pendingSaves = useRef(0);
  const saveCount = useRef(0);

  const activePlan = trainingPlans.find(p => p.id === activePlanId) ?? trainingPlans[0];
  const progress = progressByPlan[activePlanId] ?? {};
  const weekPhaseOverrides = phasesByPlan[activePlanId] ?? {};
  const weekFocusOverrides = focusByPlan[activePlanId] ?? {};

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(ACTIVE_PLAN_KEY, activePlanId);
    }
  }, [activePlanId]);

  useEffect(() => {
    const onHashChange = () => setView(viewFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const goTo = (next: View) => {
    setView(next);
    window.location.hash = next === 'form' ? 'forma' : '';
  };

  const dbRowToSession = (row: DbRow): WorkoutProgress => ({
    sessionIndex: row.session_index ?? 0,
    completed: row.completed,
    skipped: row.skipped,
    actualWorkout: row.actual_workout ?? undefined,
    activityType: row.activity_type as WorkoutProgress['activityType'],
    runType: row.run_type as WorkoutProgress['runType'],
    distanceKm: row.distance_km,
    durationSeconds: row.duration_seconds,
    elevationMeters: row.elevation_meters,
    avgHeartRate: row.avg_heart_rate,
    comment: row.comment,
    stravaUrl: row.strava_url,
    stravaActivityId: row.strava_activity_id ?? undefined,
    removed: row.removed || undefined,
    movedFrom: row.moved_from ?? undefined,
  });

  const insertSession = (
    bucket: ProgressData,
    key: string,
    session: WorkoutProgress
  ): ProgressData => {
    const existing = bucket[key] ?? [];
    const without = existing.filter(s => s.sessionIndex !== session.sessionIndex);
    const next = [...without, session].sort((a, b) => a.sessionIndex - b.sessionIndex);
    return { ...bucket, [key]: next };
  };

  const loadProgress = useCallback(async () => {
    try {
      // An answer that overlaps a save may hold the state from before it, and would put
      // that back on screen; ask again once the save is through.
      let result: ApiResult<DbRow[]> = { data: null, error: null };
      for (let attempt = 0; attempt < 20; attempt++) {
        if (pendingSaves.current > 0) await new Promise(resolve => setTimeout(resolve, 150));
        const before = saveCount.current;
        result = await api<DbRow[]>('GET', '/progress');
        if (pendingSaves.current === 0 && saveCount.current === before) break;
      }
      const { data, error: dbError } = result;

      if (dbError) {
        console.error('Error loading progress:', dbError);
        setError(`Napaka pri povezavi: ${dbError}`);
        setLoading(false);
        return null;
      }

      const grouped: Record<string, ProgressData> = {};
      data?.forEach((row: DbRow) => {
        const planId = row.plan_id || 'istrski-2026';
        if (!grouped[planId]) grouped[planId] = {};
        const session = dbRowToSession(row);
        const existing = grouped[planId][row.id] ?? [];
        grouped[planId][row.id] = [...existing, session].sort((a, b) => a.sessionIndex - b.sessionIndex);
      });
      setProgressByPlan(grouped);
      setError(null);
      return grouped;
    } catch (err) {
      console.error('Unexpected error:', err);
      setError('Nepričakovana napaka pri nalaganju');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const loadWeekOverrides = useCallback(async () => {
    const { data } = await api<{ plan_id?: string; week_num: number; phase?: string; focus?: string }[]>('GET', '/week-overrides');
    if (data) {
      const phases: Record<string, Record<number, string>> = {};
      const focuses: Record<string, Record<number, string>> = {};
      data.forEach((row: { plan_id?: string; week_num: number; phase?: string; focus?: string }) => {
        const planId = row.plan_id || 'istrski-2026';
        if (!phases[planId]) phases[planId] = {};
        if (!focuses[planId]) focuses[planId] = {};
        if (row.phase) phases[planId][row.week_num] = row.phase;
        if (row.focus) focuses[planId][row.week_num] = row.focus;
      });
      setPhasesByPlan(phases);
      setFocusByPlan(focuses);
    }
  }, []);

  // Loads the log, then attaches new Strava runs and strength sessions to it.
  // `manual` is the refresh button: it skips the interval and always answers.
  const syncStrava = useCallback(async (logged: Record<string, ProgressData>, manual: boolean) => {
    const fail = (reason: string | null) => {
      console.error('Strava sync failed:', reason);
      lastStravaSync.current = 0;
      setStravaNote({ text: 'Strava se ni sinhronizirala. Poskusi znova z gumbom Osveži.', isError: true });
    };

    // A day early, because Strava reads the date as UTC midnight; the planner cuts by local day.
    const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
    const after = [daysAgo(STRAVA_SYNC_DAYS), dayBefore(AUTO_SYNC_START)].sort()[1];
    const [strava, handled] = await Promise.all([
      fetchStravaActivities(after, undefined, undefined, 'list'),
      api<string[]>('GET', '/strava-imports'),
    ]);
    if (strava.error || !strava.data || !('activities' in strava.data)) return fail(strava.error);
    if (handled.error || !handled.data) return fail(handled.error);

    const done = new Set(handled.data);
    const imports = planStravaImports(strava.data.activities.filter(a => !done.has(a.id)), logged, trainingPlans);
    const added: StravaImport[] = [];
    let failed: string | null = null;
    for (const row of imports) {
      const { data, error } = await api<{ imported: boolean }>('POST', '/strava-import', row);
      if (error) failed = error;
      else if (data?.imported) added.push(row);
    }
    if (added.length > 0) await loadProgress();
    if (failed) return fail(failed);
    setStravaCheckedAt(new Date());
    setStravaNote(prev => {
      if (added.length > 0) return { text: `Iz Strave dodano: ${added.map(describeImport).join(', ')}`, isError: false };
      if (manual) return { text: 'Na Stravi ni novih tekov ali treningov moči', isError: false };
      return prev?.isError ? null : prev;
    });
  }, [loadProgress]);

  const loadAndSync = useCallback(async (manual = false) => {
    if (manual) setStravaBusy(true);
    const logged = await loadProgress();
    if (stravaRunning.current) return; // the running sync clears the busy state
    const due = manual || Date.now() - lastStravaSync.current >= STRAVA_SYNC_INTERVAL_MS;
    if (logged && due) {
      stravaRunning.current = true;
      lastStravaSync.current = Date.now();
      setStravaBusy(true);
      try {
        await syncStrava(logged, manual);
      } finally {
        stravaRunning.current = false;
      }
    }
    setStravaBusy(false);
  }, [loadProgress, syncStrava]);

  useEffect(() => {
    loadAndSync();
    loadWeekOverrides();
  }, [loadAndSync, loadWeekOverrides]);

  // Pick up edits made on another device when the tab comes back into view.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        loadAndSync();
        loadWeekOverrides();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [loadAndSync, loadWeekOverrides]);

  const beginSave = () => {
    pendingSaves.current += 1;
    saveCount.current += 1;
    setSyncing(true);
  };
  const endSave = () => {
    pendingSaves.current -= 1;
    setSyncing(pendingSaves.current > 0);
  };

  const saveSession = async (planId: string, key: string, data: WorkoutProgress, knownStravaId?: string) => {
    beginSave();
    const { error } = await api('PUT', '/progress', {
        id: key,
        plan_id: planId,
        session_index: data.sessionIndex,
        completed: data.completed,
        skipped: data.skipped || false,
        actual_workout: data.actualWorkout ?? null,
        activity_type: data.activityType || null,
        run_type: data.runType || null,
        distance_km: data.distanceKm ?? null,
        duration_seconds: data.durationSeconds ?? null,
        elevation_meters: data.elevationMeters ?? null,
        avg_heart_rate: data.avgHeartRate ?? null,
        comment: data.comment || null,
        strava_url: data.stravaUrl || null,
        strava_activity_id: data.stravaActivityId ?? null,
        // What this session was linked to when last loaded, so the Worker can tell an
        // unlinked session from one whose Strava import this page has not seen yet.
        known_strava_activity_id: knownStravaId ?? null,
        removed: data.removed || false,
        moved_from: data.movedFrom ?? null,
    });

    if (error) {
      console.error('Error saving session:', error);
    }
    endSave();
  };

  const handleUpdateSession = async (
    weekNum: number,
    dayIndex: number,
    sessionIndex: number,
    data: Omit<WorkoutProgress, 'sessionIndex'>,
  ) => {
    const key = dayKey(weekNum, dayIndex);
    const session: WorkoutProgress = { ...data, sessionIndex };
    const knownStravaId = progress[key]?.find(s => s.sessionIndex === sessionIndex)?.stravaActivityId;

    setProgressByPlan(prev => ({
      ...prev,
      [activePlanId]: insertSession(prev[activePlanId] ?? {}, key, session),
    }));

    await saveSession(activePlanId, key, session, knownStravaId);
  };

  const handleAddSession = async (weekNum: number, dayIndex: number) => {
    const key = dayKey(weekNum, dayIndex);
    const existing = progress[key] ?? [];
    const day = activePlan.weeks.find(w => w.week === weekNum)?.days[dayIndex];
    const nextIndex = nextSessionIndex(day ? plannedSessions(day) : [], existing);
    const newSession: WorkoutProgress = {
      sessionIndex: nextIndex,
      completed: false,
      activityType: 'other',
    };

    setProgressByPlan(prev => ({
      ...prev,
      [activePlanId]: insertSession(prev[activePlanId] ?? {}, key, newSession),
    }));

    await saveSession(activePlanId, key, newSession);
  };

  const plannedCount = (weekNum: number, dayIndex: number) => {
    const day = activePlan.weeks.find(w => w.week === weekNum)?.days[dayIndex];
    return day ? plannedSessions(day).length : 1;
  };

  const handleDeleteSession = async (weekNum: number, dayIndex: number, sessionIndex: number) => {
    // The plan is static, so a planned session is deleted by marking its slot removed;
    // the marker carries nothing else, which also frees any Strava activity it held.
    if (sessionIndex < plannedCount(weekNum, dayIndex)) {
      await handleUpdateSession(weekNum, dayIndex, sessionIndex, { completed: false, removed: true });
      return;
    }

    const key = dayKey(weekNum, dayIndex);

    setProgressByPlan(prev => {
      const planBucket = prev[activePlanId] ?? {};
      const sessions = (planBucket[key] ?? []).filter(s => s.sessionIndex !== sessionIndex);
      const nextBucket: ProgressData = { ...planBucket };
      if (sessions.length === 0) delete nextBucket[key];
      else nextBucket[key] = sessions;
      return { ...prev, [activePlanId]: nextBucket };
    });

    beginSave();
    const params = new URLSearchParams({ plan_id: activePlanId, id: key, session_index: String(sessionIndex) });
    const { error } = await api('DELETE', `/progress?${params}`);

    if (error) {
      console.error('Error deleting session:', error);
    }
    endSave();
  };

  // Moves a session to any day of the plan: it leaves its own day (as a delete) and
  // lands on the target day after the planned sessions, as a workout of its own.
  const handleMoveSession = async (
    weekNum: number,
    dayIndex: number,
    sessionIndex: number,
    targetDate: string,
    data: Omit<WorkoutProgress, 'sessionIndex'>,
  ) => {
    const week = activePlan.weeks.find(w => w.week === weekNum);
    if (!week) return;
    const sourceDate = toISODateLocal(getDateForDay(week.startDate, dayIndex));
    if (targetDate === sourceDate) return;

    let target: { weekNum: number; dayIndex: number } | null = null;
    for (const w of activePlan.weeks) {
      const i = w.days.findIndex((_, d) => toISODateLocal(getDateForDay(w.startDate, d)) === targetDate);
      if (i >= 0) { target = { weekNum: w.week, dayIndex: i }; break; }
    }
    if (!target) {
      alert('Ta datum ni v načrtu.');
      return;
    }

    const targetKey = dayKey(target.weekNum, target.dayIndex);
    const existing = progress[targetKey] ?? [];
    const nextIndex = Math.max(
      plannedCount(target.weekNum, target.dayIndex) - 1,
      ...existing.map(s => s.sessionIndex),
    ) + 1;

    // Source first: the unique Strava id must be free before the copy takes it.
    await handleDeleteSession(weekNum, dayIndex, sessionIndex);
    await handleUpdateSession(target.weekNum, target.dayIndex, nextIndex, {
      ...data,
      removed: false,
      movedFrom: sourceDate,
    });
  };

  const handleUpdateWeekPhase = async (weekNum: number, phase: string) => {
    setPhasesByPlan(prev => ({
      ...prev,
      [activePlanId]: { ...(prev[activePlanId] ?? {}), [weekNum]: phase },
    }));
    await api('PUT', '/week-overrides', { plan_id: activePlanId, week_num: weekNum, phase });
  };

  const handleUpdateWeekFocus = async (weekNum: number, focus: string) => {
    setFocusByPlan(prev => ({
      ...prev,
      [activePlanId]: { ...(prev[activePlanId] ?? {}), [weekNum]: focus },
    }));
    await api('PUT', '/week-overrides', { plan_id: activePlanId, week_num: weekNum, focus });
  };

  const lastWeek = activePlan.weeks[activePlan.weeks.length - 1];
  const planRange = {
    min: activePlan.weeks[0].startDate,
    max: toISODateLocal(getDateForDay(lastWeek.startDate, lastWeek.days.length - 1)),
  };

  // Workouts = planned non-rest sessions; one counts as completed if any session
  // logged for it is completed.
  const plannedWorkouts = activePlan.weeks.flatMap(week =>
    week.days.flatMap((day, index) =>
      sessionsByPlanned(day, progress[dayKey(week.week, index)] ?? []).filter(p => p.plan.type !== 'rest')),
  );
  const totalWorkouts = plannedWorkouts.length;
  const completedWorkouts = plannedWorkouts.filter(p => p.sessions.some(s => s.completed)).length;

  // Total km across all sessions.
  const totalKm = Object.values(progress).reduce(
    (acc, sessions) => acc + sessions.reduce((s, w) => s + (w.distanceKm || 0), 0),
    0
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-green-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Nalagam podatke...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 via-white to-orange-50 flex items-center justify-center p-4">
        <div className="text-center max-w-md">
          <div className="text-6xl mb-4">⚠️</div>
          <h1 className="text-xl font-bold text-red-700 mb-2">Napaka pri povezavi</h1>
          <p className="text-gray-600 mb-4">{error}</p>
          <p className="text-sm text-gray-500 mb-4">
            Preveri, da Cloudflare Worker <code className="bg-gray-100 px-1 rounded">running-app-api</code> teče.
          </p>
          <button
            onClick={() => {
              setLoading(true);
              setError(null);
              loadProgress();
            }}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Poskusi znova
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-green-50">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Plan tabs + form analysis */}
        <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
          {trainingPlans.map(plan => (
            <button
              key={plan.id}
              onClick={() => {
                setActivePlanId(plan.id);
                goTo('plan');
              }}
              className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                plan.id === activePlanId && view === 'plan'
                  ? 'bg-blue-600 text-white shadow'
                  : 'bg-white text-gray-600 hover:bg-blue-50 border border-gray-200'
              }`}
            >
              {plan.name}
            </button>
          ))}
          <span className="w-px bg-gray-200 shrink-0 my-1" aria-hidden />
          <button
            onClick={() => goTo('form')}
            className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
              view === 'form'
                ? 'bg-gradient-to-r from-blue-600 to-green-600 text-white shadow'
                : 'bg-white text-gray-600 hover:bg-blue-50 border border-gray-200'
            }`}
          >
            📊 Analiza forme
          </button>
        </div>

        {/* Header */}
        <Header plan={activePlan} syncing={syncing} />

        {/* Strava sync; the form page has a refresh of its own */}
        {view === 'plan' && (
          <div
            className={`mb-4 pl-4 pr-2 py-2 rounded-lg text-sm border flex items-center justify-between gap-3 ${
              stravaNote?.isError
                ? 'bg-red-50 border-red-200 text-red-700'
                : stravaNote
                  ? 'bg-green-50 border-green-200 text-green-700'
                  : 'bg-white border-gray-200 text-gray-500'
            }`}
          >
            <p role="status" className="min-w-0">
              {stravaBusy ? 'Preverjam Stravo…' : stravaNote?.text ?? 'Strava'}
              {!stravaBusy && stravaCheckedAt && !stravaNote?.isError && (
                <span className="opacity-75">
                  {' '}· preverjeno ob {stravaCheckedAt.toLocaleTimeString('sl-SI', { hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
            </p>
            <button
              onClick={() => loadAndSync(true)}
              disabled={stravaBusy}
              className="flex-shrink-0 px-3 py-1.5 rounded-md text-sm font-medium bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 disabled:opacity-50 transition-colors"
            >
              Osveži
            </button>
          </div>
        )}

        {view === 'form' ? (
          <FormAnalysis />
        ) : (
          <>
            {/* Progress Bar */}
            <ProgressBar completed={completedWorkouts} total={totalWorkouts} totalKm={totalKm} />

            {/* Weeks Accordion */}
            <div className="space-y-4">
              {activePlan.weeks.map((week) => (
                <WeekAccordion
                  key={`${activePlanId}-${week.week}`}
                  week={week}
                  progress={progress}
                  planId={activePlanId}
                  onUpdateSession={handleUpdateSession}
                  onAddSession={handleAddSession}
                  onDeleteSession={handleDeleteSession}
                  onMoveSession={handleMoveSession}
                  planRange={planRange}
                  weekPhaseOverride={weekPhaseOverrides[week.week]}
                  weekFocusOverride={weekFocusOverrides[week.week]}
                  onUpdateWeekPhase={handleUpdateWeekPhase}
                  onUpdateWeekFocus={handleUpdateWeekFocus}
                />
              ))}
            </div>
          </>
        )}

        {/* Footer */}
        <footer className="text-center mt-12 py-8">
          <div className="max-w-md mx-auto">
            <p className="text-lg italic text-gray-500 font-light">
              "Your only limit is the one you accept."
            </p>
            <div className="mt-3 w-12 h-0.5 bg-gradient-to-r from-blue-400 to-green-400 mx-auto rounded-full"></div>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default App;
