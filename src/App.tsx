import { useState, useEffect, useCallback } from 'react';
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
import { api } from './lib/api';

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
      const { data, error: dbError } = await api<DbRow[]>('GET', '/progress');

      if (dbError) {
        console.error('Error loading progress:', dbError);
        setError(`Napaka pri povezavi: ${dbError}`);
        setLoading(false);
        return;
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
    } catch (err) {
      console.error('Unexpected error:', err);
      setError('Nepričakovana napaka pri nalaganju');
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

  useEffect(() => {
    loadProgress();
    loadWeekOverrides();
  }, [loadProgress, loadWeekOverrides]);

  // Pick up edits made on another device when the tab comes back into view.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        loadProgress();
        loadWeekOverrides();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [loadProgress, loadWeekOverrides]);

  const saveSession = async (planId: string, key: string, data: WorkoutProgress) => {
    setSyncing(true);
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
        removed: data.removed || false,
        moved_from: data.movedFrom ?? null,
    });

    if (error) {
      console.error('Error saving session:', error);
    }
    setSyncing(false);
  };

  const handleUpdateSession = async (
    weekNum: number,
    dayIndex: number,
    sessionIndex: number,
    data: Omit<WorkoutProgress, 'sessionIndex'>,
  ) => {
    const key = dayKey(weekNum, dayIndex);
    const session: WorkoutProgress = { ...data, sessionIndex };

    setProgressByPlan(prev => ({
      ...prev,
      [activePlanId]: insertSession(prev[activePlanId] ?? {}, key, session),
    }));

    await saveSession(activePlanId, key, session);
  };

  const handleAddSession = async (weekNum: number, dayIndex: number) => {
    const key = dayKey(weekNum, dayIndex);
    const existing = progress[key] ?? [];
    // Skip past the planned sessions so an added activity doesn't take a planned slot.
    const day = activePlan.weeks.find(w => w.week === weekNum)?.days[dayIndex];
    const planned = day ? plannedSessions(day) : [];
    const lastPlanned = planned.reduce((last, p, i) => (p.type !== 'rest' ? i : last), -1);
    const nextIndex = Math.max(lastPlanned, ...existing.map(s => s.sessionIndex)) + 1;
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

    setSyncing(true);
    const params = new URLSearchParams({ plan_id: activePlanId, id: key, session_index: String(sessionIndex) });
    const { error } = await api('DELETE', `/progress?${params}`);

    if (error) {
      console.error('Error deleting session:', error);
    }
    setSyncing(false);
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
