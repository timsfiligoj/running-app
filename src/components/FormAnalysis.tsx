import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ISTRA_ACTIVITIES,
  LJ_ACTIVITIES_SNAPSHOT,
  PALMANOVA_ACTIVITIES_SNAPSHOT,
  PALMANOVA_START,
  SNAPSHOT_DATE,
  type BlockActivity,
  type KeyWorkout,
} from '../data/blockData';
import { fmtDateSlo, plural } from '../lib/format';
import { syncCurrentBlock } from '../lib/blockSync';
import { api } from '../lib/api';
import { toISODateLocal } from '../types';
import { MarathonForecast, forecastNow, toPoint, type ForecastPoint } from './MarathonForecast';

/** What a Strava refresh leaves behind, saved in the Worker so a reload keeps it. */
interface FormaSnapshot {
  asOf: string;
  /** Every activity since SYNC_FROM. */
  activities: BlockActivity[];
  /** Sessions with lap data pulled in by refreshes. */
  extraKeyWorkouts: KeyWorkout[];
  /** The marathon forecast at each refresh, one per day. */
  history?: ForecastPoint[];
}

/** Everything before this day is bundled with the app. */
const SYNC_FROM = PALMANOVA_START;
/** Returning to the page more often than this does not ask Strava again. */
const AUTO_REFRESH_MS = 10 * 60_000;

/** Bundled history plus what refreshes have pulled since, without duplicates. */
const withBundled = (activities: BlockActivity[]) => {
  const seen = new Set<string>();
  return [...ISTRA_ACTIVITIES, ...LJ_ACTIVITIES_SNAPSHOT, ...activities].filter(a =>
    seen.has(a.id) ? false : (seen.add(a.id), true));
};

const EMPTY: FormaSnapshot = {
  asOf: SNAPSHOT_DATE, activities: PALMANOVA_ACTIVITIES_SNAPSHOT, extraKeyWorkouts: [], history: [],
};

export function FormAnalysis() {
  const [state, setState] = useState<FormaSnapshot | null>(null);
  const [busy, setBusy] = useState(true);
  const [note, setNote] = useState<string | null>(null);
  // The saved snapshot, once read. Until then nothing may be written over it.
  const saved = useRef<FormaSnapshot | null>(null);
  const running = useRef(false);
  const lastRefresh = useRef(0);

  // Shows the saved state at once, then brings it up to date from Strava.
  const refresh = useCallback(async (manual: boolean) => {
    if (running.current) return;
    if (!manual && Date.now() - lastRefresh.current < AUTO_REFRESH_MS) return;
    running.current = true;
    setBusy(true);
    setNote(null);
    try {
      if (!saved.current) {
        const { data, error } = await api<{ data: FormaSnapshot | null }>('GET', '/snapshot?key=forma');
        if (error) {
          setNote(`Shranjenega stanja ni bilo mogoče naložiti (${error}). Poskusi znova z gumbom.`);
          return;
        }
        const snap = data?.data;
        saved.current = snap && snap.asOf > SNAPSHOT_DATE ? snap : EMPTY;
        setState(saved.current);
      }

      const prev = saved.current;
      const today = toISODateLocal(new Date());
      const r = await syncCurrentBlock(SYNC_FROM, today, prev.extraKeyWorkouts ?? [], 'palmanova');
      if (r.error || !r.activities || !r.keyWorkouts) {
        setNote(`Strava se ni osvežila (${r.error ?? 'neznana napaka'}). Prikazano je stanje ${fmtDateSlo(prev.asOf)}`);
        return;
      }
      const point = toPoint(forecastNow(withBundled(r.activities), today));
      const next: FormaSnapshot = {
        asOf: today,
        activities: r.activities,
        extraKeyWorkouts: r.keyWorkouts,
        history: [...(prev.history ?? []).filter(h => h.asOf !== today), point]
          .sort((a, b) => a.asOf.localeCompare(b.asOf)),
      };
      saved.current = next;
      setState(next);
      lastRefresh.current = Date.now();
      const { error: saveError } = await api('PUT', '/snapshot', { key: 'forma', data: next });
      if (saveError) setNote(`Osveženo, a ni shranjeno (${saveError}).`);
      else if (r.added.length > 0) setNote(`Novo izhodišče forme: ${r.added.map(w => w.name).join(', ')}`);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    refresh(false);
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(false); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refresh]);

  const allActivities = useMemo(() => withBundled(state?.activities ?? []), [state]);

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-xl shadow-lg px-4 py-3 sm:px-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="text-xs text-gray-500">
            {state ? <>Podatki iz Strave · stanje <strong className="text-gray-700">{fmtDateSlo(state.asOf)}</strong> ·
            {' '}{plural(state.activities.length, 'aktivnost', 'aktivnosti', 'aktivnosti', 'aktivnosti')} od {fmtDateSlo(SYNC_FROM)}</> : busy ? 'Nalagam zadnje stanje…' : 'Podatki niso naloženi.'}
          </div>
          <button
            onClick={() => refresh(true)}
            disabled={busy}
            className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 transition-colors"
          >
            {busy ? 'Osvežujem iz Strave…' : 'Osveži iz Strave'}
          </button>
        </div>
        {note && <div role="status" className="mt-2 text-xs text-gray-600">{note}</div>}
      </section>

      {state && <MarathonForecast
        activities={allActivities}
        keyWorkouts={state.extraKeyWorkouts ?? []}
        asOf={state.asOf}
        history={state.history ?? []}
      />}
    </div>
  );
}
