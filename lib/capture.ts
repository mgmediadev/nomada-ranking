import { DISTANCES, type DistanceKey } from "./distances";

export type Marks = Partial<Record<DistanceKey, number>>;

// Nombres de cada distancia en la pantalla de Strava (español e inglés), al inicio de la línea.
const LABELS: Record<DistanceKey, RegExp> = {
  "5": /^5\s*(km|k)\b/,
  "10": /^10\s*(km|k)\b/,
  "21": /^(medi[ao]\s*marat\w*|half[\s-]*marathon)/,
  "42": /^(marat\w*)/,
};

/** Saca las marcas de 5K, 10K, medio maratón y maratón del texto leído en una captura. */
export function marksFromText(text: string): Marks {
  const marks: Marks = {};
  for (const raw of text.split("\n")) {
    const line = raw.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/^[^a-z0-9]+/, "");
    for (const d of DISTANCES) {
      const label = line.match(LABELS[d.key]);
      if (!label) continue;
      const time = line.slice(label[0].length).match(/(?:(\d{1,2}):)?(\d{1,2}):(\d{2})/);
      if (!time) continue;
      const [, h, m, s] = time;
      if (Number(m) > 59 || Number(s) > 59) continue;
      const seconds = Number(h ?? 0) * 3600 + Number(m) * 60 + Number(s);
      if (seconds >= d.floor && seconds < 12 * 3600) marks[d.key] = seconds;
    }
  }
  return marks;
}

/** A mayor distancia, mayor tiempo. Si no se cumple, algo se leyó mal. */
export function consistent(marks: Marks) {
  const times = DISTANCES.map((d) => marks[d.key]).filter((t): t is number => t != null);
  return times.every((t, i) => i === 0 || t > times[i - 1]);
}
