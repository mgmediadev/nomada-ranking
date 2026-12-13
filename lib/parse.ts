import { Decoder, Stream } from "@garmin/fitsdk";
import { XMLParser } from "fast-xml-parser";
import { emptyBests, type RunSummary } from "./distances";
import { date } from "./format";
import { bestsFor, type Point } from "./efforts";

export type Meta = { name?: string; type?: string };
type Track = { sport: string; indoor: boolean; start: number; points: Point[]; meters?: number; seconds?: number };

const MAX_SPEED = 9; // m/s entre dos puntos; más que eso es un salto de GPS

export async function gunzip(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Quita saltos de GPS: la distancia imposible de un tramo no se acumula. */
function clean(raw: Point[]): Point[] {
  const out: Point[] = [];
  let total = 0;
  for (let i = 0; i < raw.length; i++) {
    if (i === 0) {
      out.push({ t: raw[0].t, d: 0 });
      total = 0;
      continue;
    }
    const dt = raw[i].t - raw[i - 1].t;
    const dd = raw[i].d - raw[i - 1].d;
    if (dt < 0 || dd < 0) continue;
    if (dd <= MAX_SPEED * Math.max(dt, 1)) total += dd;
    out.push({ t: raw[i].t, d: total });
  }
  return out;
}

function haversine(a: [number, number], b: [number, number]) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b[0] - a[0]) * rad) / 2) ** 2 +
    Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(((b[1] - a[1]) * rad) / 2) ** 2;
  return 12_742_000 * Math.asin(Math.sqrt(h));
}

function parseFit(bytes: Uint8Array): Track | null {
  const decoder = new Decoder(Stream.fromByteArray(bytes));
  if (!decoder.isFIT()) throw new Error("No es un archivo FIT válido");
  const { messages } = decoder.read();
  const session = (messages as any).sessionMesgs?.[0];
  const records: any[] = ((messages as any).recordMesgs ?? []).filter(
    (r: any) => r.timestamp && typeof r.distance === "number",
  );
  if (!records.length && !session) return null;
  const startDate: Date = session?.startTime ?? records[0].timestamp;
  const start = startDate.getTime();
  const sub = String(session?.subSport ?? "");
  return {
    sport: String(session?.sport ?? ""),
    indoor: /treadmill|indoor|virtual/i.test(sub),
    start,
    points: records.map((r) => ({ t: (r.timestamp.getTime() - start) / 1000, d: r.distance })),
    meters: session?.totalDistance,
    seconds: session?.totalElapsedTime,
  };
}

const xml = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@",
  removeNSPrefix: true,
  isArray: (name) => ["trk", "trkseg", "trkpt", "Activity", "Lap", "Track", "Trackpoint"].includes(name),
});

function parseXml(text: string): Track | null {
  const doc = xml.parse(text.trimStart()); // Strava antepone espacios en algunos TCX
  if (doc.gpx) {
    const trks: any[] = doc.gpx.trk ?? [];
    const pts: any[] = trks.flatMap((k) => (k.trkseg ?? []).flatMap((s: any) => s.trkpt ?? []));
    const timed = pts.filter((p) => p.time);
    if (timed.length < 2) return null;
    const start = Date.parse(timed[0].time);
    let d = 0;
    let prev: [number, number] | null = null;
    const points = timed.map((p) => {
      const pos: [number, number] = [Number(p["@lat"]), Number(p["@lon"])];
      if (prev) d += haversine(prev, pos);
      prev = pos;
      return { t: (Date.parse(p.time) - start) / 1000, d };
    });
    return { sport: String(trks[0]?.type ?? ""), indoor: false, start, points };
  }
  const activity = doc.TrainingCenterDatabase?.Activities?.Activity?.[0];
  if (activity) {
    const pts: any[] = (activity.Lap ?? []).flatMap((l: any) =>
      (l.Track ?? []).flatMap((t: any) => t.Trackpoint ?? []),
    );
    const timed = pts.filter((p) => p.Time && p.DistanceMeters != null);
    if (timed.length < 2) return null;
    const start = Date.parse(timed[0].Time);
    return {
      sport: String(activity["@Sport"] ?? ""),
      // Sin posición GPS = caminadora
      indoor: !timed.some((p) => p.Position),
      start,
      points: timed.map((p) => ({ t: (Date.parse(p.Time) - start) / 1000, d: Number(p.DistanceMeters) })),
    };
  }
  return null;
}

const isRun = (s: string) => /run|carrera|correr|^9$/i.test(s);

/**
 * Convierte un archivo de actividad (.fit, .gpx, .tcx, con o sin .gz) en un
 * resumen. Devuelve null si no es una carrera.
 */
export async function parseActivity(filename: string, bytes: Uint8Array, meta: Meta = {}): Promise<RunSummary | null> {
  let name = filename.toLowerCase();
  if (name.endsWith(".gz")) {
    bytes = await gunzip(bytes);
    name = name.slice(0, -3);
  }
  let track: Track | null;
  if (name.endsWith(".fit")) track = parseFit(bytes);
  else if (name.endsWith(".gpx") || name.endsWith(".tcx")) track = parseXml(new TextDecoder().decode(bytes));
  else throw new Error("Formato no admitido (usa FIT, GPX o TCX)");
  if (!track) return null;

  // El tipo del archivo manda; si no lo trae, se usa el del CSV de Strava.
  const sport = track.sport && track.sport !== "generic" ? track.sport : (meta.type ?? "");
  if (!isRun(sport)) return null;

  const points = clean(track.points);
  const last = points.at(-1);
  const meters = track.meters ?? last?.d ?? 0;
  const seconds = track.seconds ?? last?.t ?? 0;
  if (meters <= 100 || seconds <= 0) return null;

  const fallback = `Carrera del ${date(new Date(track.start))}`;
  return {
    start: new Date(track.start).toISOString(),
    name: (meta.name?.trim() || fallback).slice(0, 120),
    meters: Math.round(meters),
    seconds: Math.round(seconds),
    // En caminadora la distancia es estimada: cuenta para distancia, no para récords.
    bests: track.indoor ? emptyBests() : bestsFor(points),
  };
}
