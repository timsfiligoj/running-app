import { useEffect, useMemo, useRef } from 'react';
import type { BlockActivity, KeyWorkout } from '../data/blockData';
import { currentForm, weeklyEfficiency, REFERENCE_HR } from '../lib/currentForm';
import { fmtDateSlo, fmtPace, fmtTime, plural } from '../lib/format';

const pct = (share: number) => `${(Math.abs(share) * 100).toFixed(1).replace('.', ',')} %`;

/** What he could race today, over the standard distances. */
export function CurrentFormTable({ activities, keyWorkouts, asOf }: {
  activities: BlockActivity[]; keyWorkouts: KeyWorkout[]; asOf: string;
}) {
  const form = useMemo(() => currentForm(activities, keyWorkouts, asOf), [activities, keyWorkouts, asOf]);
  if (!form) return null;
  const { anchor, baseline, recent, change } = form;

  return (
    <section className="bg-white rounded-xl shadow-lg p-4 sm:p-6">
      <h2 className="text-lg font-bold text-gray-800">Trenutna forma</h2>
      <p className="text-sm text-gray-500 mt-0.5 mb-3">Ocena, kaj bi danes odtekel na tekmi. Stanje {fmtDateSlo(asOf)}</p>
      <table className="w-full">
        <thead>
          <tr className="text-left text-xs text-gray-500 uppercase tracking-wide border-b border-gray-200">
            <th className="py-2 font-medium">Razdalja</th>
            <th className="py-2 font-medium text-right">Napoved</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {form.times.map(t => (
            <tr key={t.label}>
              <td className="py-2.5 text-gray-800">{t.label}</td>
              <td className="py-2.5 text-right tabular-nums">
                <span className="text-xs text-gray-400 mr-3">{fmtPace(t.sec / t.km)} /km</span>
                <span className="text-lg font-bold text-gray-900">{fmtTime(t.sec)}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-gray-500 mt-3 leading-relaxed">
        Izhodišče: {anchor.name}, {fmtDateSlo(anchor.date)}, {fmtTime(anchor.sec)}.
        {change != null && baseline && recent
          ? <> Na lahkih tekih zadnjih 14 dni si pri pulzu {REFERENCE_HR} na {fmtPace(recent.pace)}/km, pred izhodiščem si
              bil na {fmtPace(baseline.pace)}. Polovico te razlike štejem v formo: {change > 0 ? 'počasneje' : 'hitreje'} za {pct(change)}.</>
          : <> Od takrat je premalo lahkih tekov s pulzom, da bi izmeril spremembo.</>}
        {' '}Najmanj zanesljiv je 1 km, ker ga še nisi tekel na vso moč. Za novo izhodišče odteci test (vsaj 5 km) in v
        naslov na Stravi napiši »test«.
      </p>
    </section>
  );
}

const CHART_FROM = '2026-06-01';
const LINE = '#4f46e5';

/** Pace at a fixed heart rate, week by week: the engine, independent of the plan. */
export function EfficiencyCard({ activities, asOf }: { activities: BlockActivity[]; asOf: string }) {
  const weeks = useMemo(() => weeklyEfficiency(activities, CHART_FROM, asOf), [activities, asOf]);
  // On a phone the chart scrolls; start at the latest weeks.
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => { scroller.current?.scrollTo({ left: scroller.current.scrollWidth }); }, [weeks]);
  if (weeks.length < 3) return null;

  const W = 720, H = 220, padL = 42, padR = 48, padT = 14, padB = 26;
  const t = (d: string) => Date.parse(`${d}T00:00:00Z`);
  const t0 = t(weeks[0].monday), t1 = t(weeks[weeks.length - 1].monday);
  const lo = Math.min(...weeks.map(w => w.pace)) - 5, hi = Math.max(...weeks.map(w => w.pace)) + 5;
  const x = (d: string) => padL + ((t(d) - t0) / (t1 - t0)) * (W - padL - padR);
  const y = (p: number) => padT + ((p - lo) / (hi - lo)) * (H - padT - padB); // faster is higher
  const ticks: number[] = [];
  for (let v = Math.ceil(lo / 10) * 10; v <= hi; v += 10) ticks.push(v);
  const months: string[] = [];
  for (let d = new Date(t0); d.getTime() <= t1; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    if (d.getUTCDate() === 1) months.push(d.toISOString().slice(0, 10));
  }
  const last = weeks[weeks.length - 1];
  const best = weeks.reduce((b, w) => (w.pace < b.pace ? w : b));

  return (
    <section className="bg-white rounded-xl shadow-lg p-4 sm:p-6">
      <h2 className="text-lg font-bold text-gray-800">Tempo pri pulzu {REFERENCE_HR}</h2>
      <p className="text-sm text-gray-500 mt-0.5 mb-4">
        Samo lahki teki, po tednih. Če gre črta navzgor, pri istem pulzu tečeš hitreje. To je sproten znak, da aerobna baza raste.
      </p>
      <div ref={scroller} className="overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[520px]" role="img"
             aria-label={`Tempo pri pulzu ${REFERENCE_HR} po tednih, zadnji teden ${fmtPace(last.pace)} na km`}>
          {ticks.map(v => (
            <g key={v}>
              <line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} stroke="#e5e7eb" strokeWidth={1} />
              <text x={padL - 6} y={y(v) + 3} textAnchor="end" fontSize={10} fill="#6b7280">{fmtPace(v)}</text>
            </g>
          ))}
          {months.map(m => (
            <text key={m} x={x(m)} y={H - 8} textAnchor="middle" fontSize={10} fill="#6b7280">{Number(m.slice(5, 7))}/{m.slice(2, 4)}</text>
          ))}
          <path d={weeks.map((w, i) => `${i ? 'L' : 'M'}${x(w.monday).toFixed(1)},${y(w.pace).toFixed(1)}`).join(' ')}
                fill="none" stroke={LINE} strokeWidth={2} strokeLinejoin="round" />
          {weeks.map(w => (
            <g key={w.monday}>
              <circle cx={x(w.monday)} cy={y(w.pace)} r={4} fill={LINE} stroke="#fff" strokeWidth={2} />
              <circle cx={x(w.monday)} cy={y(w.pace)} r={12} fill="transparent">
                <title>{`Teden od ${fmtDateSlo(w.monday)}: ${fmtPace(w.pace)}/km · ${plural(w.runs, 'lahek tek', 'lahka teka', 'lahki teki', 'lahkih tekov')}`}</title>
              </circle>
            </g>
          ))}
          <text x={x(last.monday) + 8} y={y(last.pace) + 4} fontSize={12} fontWeight={700} fill="#1f2937">{fmtPace(last.pace)}</text>
        </svg>
      </div>
      <p className="text-xs text-gray-500 mt-3 leading-relaxed">
        Zadnji teden z lahkim tekom {fmtPace(last.pace)}/km, najboljši {fmtPace(best.pace)}/km (teden od {fmtDateSlo(best.monday)}).
        Posamezen teden zaniha zaradi vročine, spanja ali prehlada, zato glej smer čez 3–4 tedne. Hriboviti teki, intervali in
        tempo niso všteti.
      </p>
    </section>
  );
}
