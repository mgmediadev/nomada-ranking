"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DISTANCES } from "@/lib/distances";
import { duration } from "@/lib/format";
import type { Marks } from "@/lib/capture";

export default function CaptureUpload() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [marks, setMarks] = useState<Marks | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(file?: File) {
    if (!file || busy) return;
    setBusy(true);
    setMarks(null);
    setError(null);
    try {
      const body = new FormData();
      body.set("image", file);
      const res = await fetch("/api/captura", { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "No se pudo subir la captura. Intenta de nuevo.");
      setMarks(data.marks);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo subir la captura.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <label className="block cursor-pointer border-2 border-dashed border-white p-8 text-center hover:border-reflejante focus-within:border-reflejante">
        <span className="block text-2xl font-semibold">{busy ? "Leyendo tu captura…" : "Elegir captura"}</span>
        <span className="mt-2 block text-niebla">La pantalla de Estadísticas de Strava</span>
        <input type="file" accept="image/*" className="sr-only" disabled={busy}
          onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      <div aria-live="polite" className="mt-4">
        {error && <p role="alert" className="border-l-4 border-reflejante pl-3">{error}</p>}
        {marks && (
          <div className="border border-linea p-5">
            <p className="text-xl font-semibold">Marcas publicadas</p>
            <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {DISTANCES.map((d) => (
                <div key={d.key}>
                  <dt className="text-niebla">{d.label}</dt>
                  <dd className="font-crono text-3xl font-bold">{marks[d.key] ? duration(marks[d.key]!) : "Sin leer"}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-sm text-niebla">Si algo no coincide con tu captura, quita las marcas en “Mi cuenta” y sube otra.</p>
            <Link href="/" className="boton mt-4">Ver el ranking</Link>
          </div>
        )}
      </div>
    </div>
  );
}
