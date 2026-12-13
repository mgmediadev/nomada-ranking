import { DISTANCES, emptyBests, type Bests } from "./distances";

/** Punto de un recorrido: segundos desde el inicio y metros acumulados. */
export type Point = { t: number; d: number };

/**
 * Menor tiempo transcurrido (incluye pausas, como en una carrera) en el que se
 * cubrió `meters` de forma continua. Interpola el punto de arranque.
 */
export function bestTime(points: Point[], meters: number): number | null {
  let best = Infinity;
  let i = 0;
  for (let j = 1; j < points.length; j++) {
    const target = points[j].d - meters;
    if (target < 0) continue;
    while (i + 1 < j && points[i + 1].d <= target) i++;
    const a = points[i];
    const b = points[i + 1];
    const span = b.d - a.d;
    const start = span > 0 ? a.t + ((target - a.d) / span) * (b.t - a.t) : a.t;
    best = Math.min(best, points[j].t - start);
  }
  return Number.isFinite(best) ? Math.round(best) : null;
}

export function bestsFor(points: Point[]): Bests {
  const out = emptyBests();
  for (const d of DISTANCES) {
    const time = bestTime(points, d.meters);
    // Un tiempo por debajo del récord mundial es un error de GPS o un trayecto en vehículo.
    out[d.key] = time != null && time >= d.floor ? time : null;
  }
  return out;
}
