import { useMemo } from 'react';
import type { BlockActivity, KeyWorkout } from '../data/blockData';
import { bazaZimaPlan } from '../data/bazaZimaPlan';
import { bratislavaPlan } from '../data/bratislavaPlan';
import { palmanovaPlan } from '../data/palmanovaPlan';
import {
  forecastMarathon,
  addDays,
  mondayOf,
  MARATHON_KM,
  MARATHON_DATE,
  PERSONAL_RATIO,
  LONG_RUN_FULL_KM,
  LONG_RUN_PENALTY_PER_KM,
  type Estimate,
  type MarathonForecast as Forecast,
} from '../lib/marathonForecast';
import { fmtPace, fmtTime, fmtDateSlo } from '../lib/format';
import { CurrentFormTable, EfficiencyCard } from './CurrentForm';

/** Agreed goal band: 3:15–3:20. */
const GOAL_FAST = 3 * 3600 + 15 * 60;
const GOAL_SLOW = 3 * 3600 + 20 * 60;

/** The forecast as the app runs it: base + Bratislava fill the window, Palmanova counts toward compliance. */
export const forecastNow = (activities: BlockActivity[], asOf: string): Forecast =>
  forecastMarathon(activities, [bazaZimaPlan, bratislavaPlan], asOf, [palmanovaPlan]);

/** One refresh's forecast, kept so weekly refreshes show whether the block is working. */
export interface ForecastPoint {
  asOf: string;
  today: number;
  realistic: number;
  optimistic: number;
  conservative: number;
  compliance: number;
  kmPerWeek: number;
}

export const toPoint = (f: Forecast): ForecastPoint => ({
  asOf: f.asOf,
  today: f.today.time,
  realistic: f.realistic.estimate.time,
  optimistic: f.scenarios[0].estimate.time,
  conservative: f.scenarios[2].estimate.time,
  compliance: f.compliance,
  kmPerWeek: f.today.kmPerWeek,
});

const signedMin = (sec: number) => {
  const s = Math.round(Math.abs(sec));
  const txt = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  return sec < -0.5 ? `−${txt}` : sec > 0.5 ? `+${txt}` : '±0:00';
};

const minutes = (sec: number) => `${sec > 0 ? '+' : ''}${Math.round(sec / 60)} min`;
const dm = (isoDate: string) => {
  const [, m, d] = isoDate.split('-').map(Number);
  return `${d}.${m}.`;
};

function Breakdown({ e }: { e: Estimate }) {
  return (
    <>
      <td className="py-2 text-right tabular-nums text-gray-600">{e.kmPerWeek.toFixed(1)}</td>
      <td className="py-2 text-right tabular-nums text-gray-600">{fmtPace(e.pace)}</td>
      <td className="py-2 text-right tabular-nums text-gray-600">{e.longestKm.toFixed(1)} km</td>
      <td className="py-2 text-right tabular-nums text-gray-700">{fmtTime(e.training)}</td>
      <td className={`py-2 text-right tabular-nums ${e.longRunPenalty > 0 ? 'text-amber-600' : 'text-gray-400'}`}>
        {e.longRunPenalty > 0 ? minutes(e.longRunPenalty) : '0'}
      </td>
      <td className="py-2 text-right tabular-nums text-gray-700">{fmtTime(e.speed)}</td>
      <td className="py-2 text-right tabular-nums font-semibold text-gray-900">{fmtTime(e.time)}</td>
    </>
  );
}

const SOURCE_TONE = {
  izmerjeno: 'bg-emerald-100 text-emerald-700',
  'v teku': 'bg-amber-100 text-amber-700',
  plan: 'bg-gray-100 text-gray-500',
};

/** The whole block week by week: run where it is run, plan where it is still ahead. */
function WeeksTable({ f }: { f: Forecast }) {
  return (
    <section className="bg-white rounded-xl shadow-lg p-4 sm:p-6">
      <h2 className="text-lg font-bold text-gray-800">Tedni, ki štejejo</h2>
      <p className="text-sm text-gray-500 mt-0.5 mb-4">
        Odtečeni tedni štejejo s Strave, ne glede na plan. Teden v teku je odtečeno + plan preostalih dni.
        Prihodnji tedni so plan × {Math.round(f.compliance * 100)} %, kolikor ga v povprečju odtečeš.
      </p>
      <div className="overflow-x-auto -mx-4 sm:mx-0 px-4 sm:px-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-gray-500 uppercase tracking-wide border-b border-gray-200">
              <th className="py-2 font-medium">Teden</th>
              <th className="py-2 font-medium text-right">Plan</th>
              <th className="py-2 font-medium text-right">Odtečeno</th>
              <th className="py-2 font-medium text-right">Računa</th>
              <th className="py-2 font-medium text-right">Najdaljši</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {f.blockWeeks.map(w => (
              <tr key={w.monday} className={w.counts ? 'bg-indigo-50/60' : ''}>
                <td className="py-1.5 pl-2 text-gray-700 whitespace-nowrap">
                  {dm(w.monday)}{w.planned && <span className="text-[11px] text-gray-400"> · T{w.planned.week}</span>}
                </td>
                <td className="py-1.5 text-right tabular-nums text-gray-500">{w.planned ? `${w.planned.km} km` : '–'}</td>
                <td className="py-1.5 text-right tabular-nums text-gray-500">
                  {w.source === 'plan' ? '–' : `${w.actualKm.toFixed(0)} km`}
                </td>
                <td className="py-1.5 text-right tabular-nums font-medium text-gray-800 whitespace-nowrap">
                  {w.km.toFixed(0)} km
                  <span className={`block w-fit ml-auto sm:inline sm:ml-1.5 text-[10px] px-1.5 py-0.5 rounded ${SOURCE_TONE[w.source]}`}>{w.source}</span>
                </td>
                <td className="py-1.5 pr-2 text-right tabular-nums text-gray-500">{w.longestKm.toFixed(0)} km</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500 mt-3 leading-relaxed">
        <span className="inline-block w-3 h-3 rounded-sm bg-indigo-100 align-[-2px] mr-1" />
        Obarvanih 8 tednov gre neposredno v napoved za 11.4. Prejšnji vplivajo prek deleža plana, ki ga odtečeš.
      </p>
    </section>
  );
}

export function MarathonForecast({ activities, keyWorkouts, asOf, history }: {
  activities: BlockActivity[]; keyWorkouts: KeyWorkout[]; asOf: string; history: ForecastPoint[];
}) {
  const f = useMemo(() => forecastNow(activities, asOf), [activities, asOf]);
  // The page refreshes daily, so the table keeps the last point of each week.
  const points = [...history]
    .sort((a, b) => b.asOf.localeCompare(a.asOf))
    .filter((pt, i, all) => i === 0 || mondayOf(pt.asOf) !== mondayOf(all[i - 1].asOf));
  const r = f.realistic.estimate;
  const opt = f.scenarios[0].estimate.time;
  const cons = f.scenarios[2].estimate.time;
  const status = r.time <= GOAL_FAST ? 'pod ciljem' : r.time <= GOAL_SLOW ? 'v cilju' : 'nad ciljem';
  const measuredWeeks = f.realistic.weeks.filter(w => w.source === 'izmerjeno').length;

  return (
    <div className="space-y-6">
      {/* ── Hero ───────────────────────────────────────────────────────────── */}
      <section className="bg-gradient-to-br from-indigo-700 to-blue-600 rounded-xl shadow-lg p-5 sm:p-7 text-white">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="text-xs uppercase tracking-widest text-white/70">
              Napoved · Bratislava maraton · {fmtDateSlo(MARATHON_DATE)}
            </div>
            <div className="text-5xl sm:text-6xl font-bold tabular-nums mt-1">{fmtTime(r.time)}</div>
            <div className="text-white/80 text-sm mt-1">
              {fmtPace(r.time / MARATHON_KM)} /km · razpon {fmtTime(opt)} – {fmtTime(cons)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-3xl sm:text-4xl font-bold">{Math.max(0, f.daysToRace)}</div>
            <div className="text-xs uppercase tracking-wide text-white/70">dni do tekme</div>
            <div className={`inline-block mt-3 px-3 py-1 rounded-full text-sm font-bold ${
              status === 'nad ciljem' ? 'bg-amber-300 text-amber-900' : 'bg-white text-indigo-700'
            }`}>
              3:15–3:20 {status}
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="bg-white/15 rounded-lg p-3.5">
            <div className="text-[11px] uppercase tracking-wide text-white/70">Maraton danes · če bi ga tekel ta konec tedna</div>
            <div className="text-2xl font-bold tabular-nums mt-0.5">{fmtTime(f.today.time)}</div>
            <div className="text-[11px] text-white/70 mt-1 leading-snug">
              Izmerjeno iz zadnjih 8 tednov: {f.today.kmPerWeek.toFixed(1)} km/teden @ {fmtPace(f.today.pace)},
              najdaljši tek {f.today.longestKm.toFixed(1)} km
              {f.today.longRunPenalty > 0 && <> (kazen {minutes(f.today.longRunPenalty)})</>}.
            </div>
          </div>
          <div className="bg-white/15 rounded-lg p-3.5">
            <div className="text-[11px] uppercase tracking-wide text-white/70">Na čem stoji napoved</div>
            <div className="text-2xl font-bold tabular-nums mt-0.5">
              {measuredWeeks} / 8<span className="text-base font-normal"> tednov izmerjenih</span>
            </div>
            <div className="text-[11px] text-white/70 mt-1 leading-snug">
              Šteje 8 tednov pred tekmo ({dm(f.realistic.weeks[0].monday)}–{dm(addDays(f.realistic.weeks[7].monday, 6))}).
              {measuredWeeks === 0
                ? ' Vsi so še pred tabo, zato je volumen zaenkrat plan, ne Strava.'
                : ' Odtečeni tedni štejejo s Strave, ostali po planu.'}
            </div>
          </div>
        </div>

        <p className="text-sm text-white/85 mt-5 leading-relaxed">
          Povprečje dveh signalov. <strong>Trening</strong>: Tandova formula iz km na teden in povprečnega tempa
          zadnjih 8 tednov pred tekmo, s kaznijo za dolge teke pod {LONG_RUN_FULL_KM} km. <strong>Hitrost</strong>:
          zadnji polmaraton ({f.hm.name}, {fmtTime(f.hm.sec)}) × {PERSONAL_RATIO} — tvoje razmerje iz maratonov 3:47 in 3:54.
          Tvoj najdaljši tek v zadnjih 12 mesecih je {f.longestLastYear.toFixed(1)} km.
        </p>
      </section>

      <CurrentFormTable activities={activities} keyWorkouts={keyWorkouts} asOf={asOf} />

      <WeeksTable f={f} />

      <EfficiencyCard activities={activities} asOf={asOf} />

      {/* ── Scenarios ──────────────────────────────────────────────────────── */}
      <section className="bg-white rounded-xl shadow-lg p-4 sm:p-6">
        <h2 className="text-lg font-bold text-gray-800">Trije scenariji</h2>
        <p className="text-sm text-gray-500 mt-0.5 mb-4">
          Razlika je samo v tem, koliko plana boš odtekel v tednih, ki so še pred tabo.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          {f.scenarios.map(sc => (
            <div key={sc.key} className={`rounded-lg p-3.5 border ${
              sc.key === 'realistic' ? 'border-indigo-300 bg-indigo-50' : 'border-gray-200'
            }`}>
              <div className="text-sm font-semibold text-gray-800">{sc.label}</div>
              <div className={`text-2xl font-bold tabular-nums mt-1 ${
                sc.key === 'realistic' ? 'text-indigo-700' : 'text-gray-700'
              }`}>{fmtTime(sc.estimate.time)}</div>
              <div className="text-xs text-gray-500 mt-0.5">
                {sc.estimate.kmPerWeek.toFixed(0)} km/teden · najdaljši {sc.estimate.longestKm.toFixed(0)} km
              </div>
              <div className="text-[11px] text-gray-400 mt-2 leading-snug">{sc.note}</div>
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-500 mt-4 leading-relaxed">
          {f.complianceMeasured
            ? `Delež plana je izmerjen, ne predpostavljen: v zadnjih ${f.complianceWeeks} odtečenih tednih plana si pokril ${f.complianceRunKm.toFixed(0)} od ${f.compliancePlannedKm} planiranih km. Napoved računa s ${Math.round(f.compliance * 100)} % (najmanj 60 %). Kilometri nad planom tedna ne nadomestijo izpuščenih drugje, tedni s tekmo ne štejejo.`
            : `Še ni treh odtečenih tednov plana, zato realistično vzame ${Math.round(f.compliance * 100)} % planiranih km.`}
          {' '}Tedni, ki so še pred tabo, štejejo s tempom {fmtPace(f.futurePace)} ({f.futurePaceSource}).
          {' '}Sama hitrost bi dala {fmtTime(f.speedCeiling)} (Riegel iz polmaratona). To je strop, če vzdržljivost ne bi bila omejitev, ne pa napoved.
        </p>
      </section>

      {/* ── Breakdown ──────────────────────────────────────────────────────── */}
      <section className="bg-white rounded-xl shadow-lg p-4 sm:p-6">
        <h2 className="text-lg font-bold text-gray-800">Iz česa je številka</h2>
        <p className="text-sm text-gray-500 mt-0.5 mb-4">
          Napoved = (trening + kazen za dolgi tek + hitrost) ÷ 2.
        </p>
        <div className="overflow-x-auto -mx-4 sm:mx-0 px-4 sm:px-0">
          <table className="w-full text-sm min-w-[640px]">
            <thead>
              <tr className="text-left text-xs text-gray-500 uppercase tracking-wide border-b border-gray-200">
                <th className="py-2 font-medium"></th>
                <th className="py-2 font-medium text-right">km / teden</th>
                <th className="py-2 font-medium text-right">Tempo</th>
                <th className="py-2 font-medium text-right">Najdaljši</th>
                <th className="py-2 font-medium text-right">Trening</th>
                <th className="py-2 font-medium text-right">Kazen</th>
                <th className="py-2 font-medium text-right">Hitrost</th>
                <th className="py-2 font-medium text-right">Napoved</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              <tr>
                <td className="py-2 pr-3 text-gray-800">Danes<div className="text-[11px] text-gray-400">zadnjih 8 tednov</div></td>
                <Breakdown e={f.today} />
              </tr>
              {f.scenarios.map(sc => (
                <tr key={sc.key} className={sc.key === 'realistic' ? 'bg-indigo-50/50' : ''}>
                  <td className="py-2 pr-3 text-gray-800">11.4. · {sc.label.toLowerCase()}
                    <div className="text-[11px] text-gray-400">8 tednov pred tekmo</div>
                  </td>
                  <Breakdown e={sc.estimate} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ── History ────────────────────────────────────────────────────────── */}
      <section className="bg-white rounded-xl shadow-lg p-4 sm:p-6">
        <h2 className="text-lg font-bold text-gray-800">Napredek po osvežitvah</h2>
        <p className="text-sm text-gray-500 mt-0.5 mb-4">
          Vsaka osvežitev iz Strave shrani napoved tistega dne. Napredek je samo tisto, kar realistična napoved
          izgubi, ko se tedni plana spremenijo v odtečene tedne.
        </p>
        {points.length === 0 ? (
          <div className="text-sm text-gray-400">Še ni shranjenih osvežitev. Prva se shrani ob naslednji osvežitvi iz Strave.</div>
        ) : (
          <div className="overflow-x-auto -mx-4 sm:mx-0 px-4 sm:px-0">
            <table className="w-full text-sm min-w-[520px]">
              <thead>
                <tr className="text-left text-xs text-gray-500 uppercase tracking-wide border-b border-gray-200">
                  <th className="py-2 font-medium">Stanje</th>
                  <th className="py-2 font-medium text-right">Realistično</th>
                  <th className="py-2 font-medium text-right">Sprememba</th>
                  <th className="py-2 font-medium text-right">Razpon</th>
                  <th className="py-2 font-medium text-right">Danes</th>
                  <th className="py-2 font-medium text-right">Delež plana</th>
                  <th className="py-2 font-medium text-right">km / teden</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {points.map((pt, i) => {
                  const prev = points[i + 1];
                  const delta = prev ? pt.realistic - prev.realistic : null;
                  return (
                    <tr key={pt.asOf}>
                      <td className="py-2 text-gray-700">{fmtDateSlo(pt.asOf)}</td>
                      <td className="py-2 text-right tabular-nums font-semibold text-gray-900">{fmtTime(pt.realistic)}</td>
                      <td className={`py-2 text-right tabular-nums ${
                        delta == null ? 'text-gray-300' : delta < 0 ? 'text-green-600' : delta > 0 ? 'text-red-500' : 'text-gray-500'
                      }`}>{delta == null ? '–' : signedMin(delta)}</td>
                      <td className="py-2 text-right tabular-nums text-gray-500">{fmtTime(pt.optimistic)} – {fmtTime(pt.conservative)}</td>
                      <td className="py-2 text-right tabular-nums text-gray-500">{fmtTime(pt.today)}</td>
                      <td className="py-2 text-right tabular-nums text-gray-500">{Math.round(pt.compliance * 100)} %</td>
                      <td className="py-2 text-right tabular-nums text-gray-500">{pt.kmPerWeek.toFixed(1)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-gray-400 mt-3 leading-relaxed">
          Za vsak teden je prikazana zadnja osvežitev. Do 8.2. se napoved za 11.4. premika samo z deležem plana, s
          tempom tekov in z novim polmaratonom; od takrat vsak teden zamenja plan z dejansko odtečenim.
        </p>
      </section>

      {/* ── Where it can be wrong ──────────────────────────────────────────── */}
      <section className="bg-white rounded-xl shadow-lg p-4 sm:p-6">
        <h2 className="text-lg font-bold text-gray-800">Kje se napoved lahko moti</h2>
        <ul className="mt-3 text-sm text-gray-600 space-y-2 leading-relaxed list-disc list-inside marker:text-gray-300">
          <li>
            <strong>Vzdržljivost na 30+ km se izmeri šele na ključnem teku 32 km (Ned 14.3.).</strong> Najdaljši tek
            zadnjih 12 mesecev je {f.longestLastYear.toFixed(1)} km. Šele zadnjih 12 km na 4:35–4:40 pokaže, ali je 4:40 tvoj tempo.
          </li>
          <li>
            Kazen za dolgi tek ({LONG_RUN_PENALTY_PER_KM} s za vsak km pod {LONG_RUN_FULL_KM}) je ocena, ne meritev.
            Na obeh maratonih si udaril v zid pri 25–28 km. Če se to ponovi, izgubiš 10–20 min in nobena od teh
            številk ne drži.
          </li>
          <li>
            Plan ima vrh 74 km na teden. Leta 2026 tvoj najvišji teden ni presegel 67 km in dva tedna pri 65 km sta že
            prinesla težave. Kilometri nad tem so neizmerjeni, zato realistično računa z deležem plana, ki ga dejansko
            pretečeš.
          </li>
          <li>
            Tandova formula ni umerjena nate. Na tvojih podatkih da maraton približno 20 min počasneje od Riegla, ker
            vidi samo volumen. Zato šteje pol. Druga polovica je tvoja hitrost s povprečnim razmerjem obeh maratonov
            ({PERSONAL_RATIO}), ne boljšim. Vreme v aprilu (lahko 20 °C) ni zajeto.
          </li>
          <li>
            Na obeh jesenskih polmaratonih 2026 si dobil krč pri ~19 km (najprej meča, nato obe stegni). Moč nog je del
            napovedi, ki ga številke ne vidijo. Spanje z Lanom prav tako ne.
          </li>
          <li>
            Polmaraton se zamenja sam: ko na Stravi nastane novejši polmaraton v tekmovalnem tempu, posnet kot
            samostojna aktivnost brez ogrevanja, signal hitrosti uporabi njega.
          </li>
        </ul>
      </section>
    </div>
  );
}
