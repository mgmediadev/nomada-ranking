"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DISTANCES, invalidReason } from "@/lib/distances";
import { duration, km } from "@/lib/format";
import type { ImportResult } from "@/lib/importer";

type Done = ImportResult & { saved: number; rejected: number };

export default function Uploader() {
  const router = useRouter();
  const [progress, setProgress] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handle(files: File[]) {
    if (!files.length || progress) return;
    setDone(null);
    setError(null);
    try {
      setProgress("Abriendo archivo…");
      const { importFiles } = await import("@/lib/importer");
      const result = await importFiles(files, (n, total) => setProgress(`Leyendo actividad ${n} de ${total}`));
      if (!result.runs.length) {
        setError(result.failed.length
          ? "No se pudo leer el archivo. Sube el ZIP de Strava o un archivo FIT, GPX o TCX."
          : "No encontré carreras en ese archivo.");
        return;
      }
      const valid = result.runs.filter((r) => !invalidReason(r));
      let saved = 0;
      let rejected = result.runs.length - valid.length;
      for (let i = 0; i < valid.length; i += 500) {
        setProgress("Guardando…");
        const res = await fetch("/api/actividades", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ runs: valid.slice(i, i + 500) }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? "No se pudo guardar. Intenta de nuevo.");
        saved += data.saved;
        rejected += data.rejected;
      }
      setDone({ ...result, saved, rejected });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo procesar el archivo.");
    } finally {
      setProgress(null);
    }
  }

  return (
    <div>
      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); handle([...e.dataTransfer.files]); }}
        className="block cursor-pointer border-2 border-dashed border-linea p-10 text-center hover:border-white focus-within:border-reflejante">
        <span className="block text-2xl font-semibold">Elegir o arrastrar archivos</span>
        <span className="mt-2 block text-niebla">ZIP de Strava, o actividades en FIT, GPX o TCX</span>
        <input type="file" multiple className="sr-only" disabled={!!progress} accept=".zip,.fit,.gpx,.tcx,.gz"
          onChange={(e) => { handle([...(e.target.files ?? [])]); e.target.value = ""; }} />
      </label>

      <div aria-live="polite" className="mt-4">
        {progress && <p>{progress}</p>}
        {error && <p role="alert" className="border-l-4 border-reflejante pl-3">{error}</p>}
        {done && (
          <div className="border border-linea p-5">
            <p className="text-xl font-semibold">{done.saved === 1 ? "1 carrera guardada" : `${done.saved} carreras guardadas`}</p>
            <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {DISTANCES.map((d) => {
                const times = done.runs.map((r) => r.bests[d.key]).filter((t): t is number => t != null);
                return (
                  <div key={d.key}>
                    <dt className="text-niebla">{d.label}</dt>
                    <dd className="font-crono text-3xl font-bold">{times.length ? duration(Math.min(...times)) : "Sin marca"}</dd>
                  </div>
                );
              })}
              <div>
                <dt className="text-niebla">Más larga</dt>
                <dd className="font-crono text-3xl font-bold">{km(Math.max(...done.runs.map((r) => r.meters)))} km</dd>
              </div>
            </dl>
            {done.skipped > 0 && <p className="mt-3 text-sm text-niebla">{done.skipped} actividades no eran carreras y se omitieron.</p>}
            {done.rejected > 0 && <p className="mt-1 text-sm text-niebla">{done.rejected} tenían datos imposibles (GPS o fecha) y no se guardaron.</p>}
            {done.failed.length > 0 && <p className="mt-1 text-sm text-niebla">{done.failed.length} archivos no se pudieron leer.</p>}
            <Link href="/" className="boton mt-4">Ver el ranking</Link>
          </div>
        )}
      </div>
    </div>
  );
}
