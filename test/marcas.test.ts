import { test } from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { Encoder, Profile } from "@garmin/fitsdk";
import { bestTime, bestsFor } from "../lib/efforts";
import { parseActivity } from "../lib/parse";
import { invalidReason } from "../lib/distances";

const steady = (meters: number, speed: number) =>
  Array.from({ length: Math.ceil(meters / speed) + 1 }, (_, t) => ({ t, d: t * speed }));

test("ritmo constante", () => {
  assert.equal(bestTime(steady(6000, 4), 5000), 1250);
  assert.equal(bestTime(steady(4000, 4), 5000), null);
});

test("encuentra el tramo rápido en medio de la salida", () => {
  const pts = [{ t: 0, d: 0 }, { t: 1000, d: 3000 }, { t: 2200, d: 8000 }, { t: 3200, d: 10000 }];
  assert.equal(bestTime(pts, 5000), 1200);
});

test("descarta tiempos imposibles", () => {
  assert.equal(bestsFor(steady(6000, 8))["5"], null);
});

const gpx = (type: string, seconds: number, jumpAt = -1) => {
  const start = Date.parse("2026-11-01T13:00:00Z");
  let lat = 29.07;
  const pts = Array.from({ length: seconds + 1 }, (_, t) => {
    lat += 3.5 / 111_195;
    if (t === jumpAt) lat += 0.02; // salto de ~2 km
    return `<trkpt lat="${lat}" lon="-110.95"><time>${new Date(start + t * 1000).toISOString()}</time></trkpt>`;
  }).join("");
  return new TextEncoder().encode(`<?xml version="1.0"?><gpx><trk><type>${type}</type><trkseg>${pts}</trkseg></trk></gpx>`);
};

test("GPX comprimido de una carrera", async () => {
  const run = (await parseActivity("a.gpx.gz", gzipSync(gpx("running", 1600)), { name: "Fondo" }))!;
  assert.equal(run.name, "Fondo");
  assert.ok(Math.abs(run.meters - 5600) < 10, String(run.meters));
  assert.ok(Math.abs(run.bests["5"]! - 1429) <= 2, String(run.bests["5"]));
  assert.equal(invalidReason(run), null);
});

test("un salto de GPS no regala distancia", async () => {
  const run = (await parseActivity("a.gpx", gpx("running", 1600, 500)))!;
  assert.ok(run.meters < 5610, String(run.meters));
  assert.ok(run.bests["5"]! > 1400);
});

test("ignora bicicleta", async () => {
  assert.equal(await parseActivity("a.gpx", gpx("cycling", 600)), null);
});

function fit(subSport: string) {
  const encoder = new Encoder();
  const start = new Date("2026-10-04T12:00:00Z");
  const num = Profile.MesgNum;
  const write = (n: number, mesg: object) => encoder.onMesg(n, mesg as never);
  write(num.FILE_ID, { type: "activity", timeCreated: start });
  for (let t = 0; t <= 2000; t += 5) {
    write(num.RECORD, { timestamp: new Date(start.getTime() + t * 1000), distance: t * 3.125 });
  }
  write(num.SESSION, {
    timestamp: new Date(start.getTime() + 2_000_000), startTime: start, sport: "running", subSport,
    totalDistance: 6250, totalElapsedTime: 2000,
  });
  return encoder.close();
}

test("FIT de carrera", async () => {
  const run = (await parseActivity("a.fit", fit("generic")))!;
  assert.equal(run.meters, 6250);
  assert.equal(run.bests["5"], 1600);
  assert.equal(run.bests["10"], null);
});

test("caminadora cuenta distancia pero no récords", async () => {
  const run = (await parseActivity("a.fit", fit("treadmill")))!;
  assert.equal(run.meters, 6250);
  assert.equal(run.bests["5"], null);
});

test("el servidor rechaza marcas inventadas", () => {
  const base = { start: "2026-01-01T00:00:00Z", name: "x", meters: 6000, seconds: 1800 };
  const bests = { "5": 100, "10": null, "21": null, "42": null };
  assert.equal(invalidReason({ ...base, bests }), "marca 5K");
  assert.equal(invalidReason({ ...base, bests: { ...bests, "5": null, "10": 1700 } }), "marca 10K");
});
