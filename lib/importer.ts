import { BlobReader, TextWriter, Uint8ArrayWriter, ZipReader, type Entry, type FileEntry } from "@zip.js/zip.js";
import { parseCsv } from "./csv";
import { parseActivity, type Meta } from "./parse";
import type { RunSummary } from "./distances";

export type ImportResult = { runs: RunSummary[]; skipped: number; failed: string[] };

const ACTIVITY = /\.(fit|gpx|tcx)(\.gz)?$/i;

/**
 * Los encabezados de activities.csv cambian con el idioma de la cuenta, así que
 * se usan posiciones: 2 = nombre, 3 = tipo. La columna del archivo se detecta por su valor.
 */
function readIndex(csv: string): Map<string, Meta> {
  const map = new Map<string, Meta>();
  for (const row of parseCsv(csv).slice(1)) {
    const file = row.find((v) => v.startsWith("activities/"));
    if (file) map.set(file, { name: row[2], type: row[3] });
  }
  return map;
}

/** Procesa en el navegador el ZIP de Strava o archivos sueltos. Los recorridos GPS no salen del equipo. */
export async function importFiles(files: File[], onProgress: (done: number, total: number) => void): Promise<ImportResult> {
  const result: ImportResult = { runs: [], skipped: 0, failed: [] };
  const jobs: { name: string; meta: Meta; read: () => Promise<Uint8Array> }[] = [];
  const readers: ZipReader<Blob>[] = [];

  for (const file of files) {
    if (/\.zip$/i.test(file.name)) {
      const reader = new ZipReader(new BlobReader(file));
      readers.push(reader);
      const entries = (await reader.getEntries()).filter((e: Entry): e is FileEntry => !e.directory);
      const csv = entries.find((e) => e.filename === "activities.csv");
      const index = csv ? readIndex(await csv.getData(new TextWriter())) : new Map<string, Meta>();
      for (const e of entries) {
        if (e.filename.startsWith("activities/") && ACTIVITY.test(e.filename)) {
          jobs.push({ name: e.filename, meta: index.get(e.filename) ?? {}, read: () => e.getData(new Uint8ArrayWriter()) });
        }
      }
    } else {
      jobs.push({
        name: file.name,
        // Un archivo suelto sin deporte declarado se toma como carrera: el usuario lo eligió.
        meta: { type: "run" },
        read: async () => new Uint8Array(await file.arrayBuffer()),
      });
    }
  }

  for (let i = 0; i < jobs.length; i++) {
    const job = jobs[i];
    try {
      const run = await parseActivity(job.name, await job.read(), job.meta);
      if (run) result.runs.push(run);
      else result.skipped++;
    } catch {
      result.failed.push(job.name);
    }
    if (i % 5 === 0 || i === jobs.length - 1) {
      onProgress(i + 1, jobs.length);
      await new Promise((r) => setTimeout(r)); // deja respirar a la interfaz
    }
  }
  await Promise.all(readers.map((r) => r.close()));
  return result;
}
