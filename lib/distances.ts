// floor = tiempo mínimo creíble en segundos (un poco por debajo del récord mundial).
export const DISTANCES = [
  { key: "5", label: "5K", meters: 5000, floor: 750 },
  { key: "10", label: "10K", meters: 10000, floor: 1560 },
  { key: "21", label: "21K", meters: 21097, floor: 3400 },
  { key: "42", label: "42K", meters: 42195, floor: 7100 },
] as const;

export type DistanceKey = (typeof DISTANCES)[number]["key"];
export type Bests = Record<DistanceKey, number | null>;

export type RunSummary = {
  start: string; // ISO 8601
  name: string;
  meters: number;
  seconds: number;
  bests: Bests;
};

export const emptyBests = (): Bests => ({ "5": null, "10": null, "21": null, "42": null });

/** Devuelve el motivo por el que un resumen no es válido, o null si lo es. */
export function invalidReason(r: RunSummary): string | null {
  const t = Date.parse(r?.start);
  if (!Number.isFinite(t) || t < Date.parse("2000-01-01") || t > Date.now() + 86_400_000) return "fecha";
  if (typeof r.name !== "string") return "nombre";
  if (!(r.meters > 100 && r.meters < 400_000)) return "distancia";
  if (!(r.seconds > 0 && r.seconds < 7 * 86_400)) return "duración";
  if (r.meters / r.seconds > 7) return "ritmo";
  for (const d of DISTANCES) {
    const b = r.bests?.[d.key];
    if (b == null) continue;
    if (!Number.isFinite(b) || b < d.floor || b > r.seconds + 1 || r.meters < d.meters * 0.999) return `marca ${d.label}`;
  }
  return null;
}
