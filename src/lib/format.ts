/** Seconds per km -> "4:26" */
export function fmtPace(secPerKm: number): string {
  if (!Number.isFinite(secPerKm) || secPerKm <= 0) return '–';
  const s = Math.round(secPerKm);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Seconds -> "1:28:40" */
export function fmtTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '–';
  const s = Math.round(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
    : `${m}:${String(r).padStart(2, '0')}`;
}

/** Slovenian dual/plural agreement: 1 trening, 2 treninga, 3 treningi, 5 treningov. */
export function plural(n: number, one: string, two: string, few: string, many: string): string {
  const r = n % 100;
  if (r === 1) return `${n} ${one}`;
  if (r === 2) return `${n} ${two}`;
  if (r === 3 || r === 4) return `${n} ${few}`;
  return `${n} ${many}`;
}

export function fmtDateSlo(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d}.${m}.${y}`;
}
