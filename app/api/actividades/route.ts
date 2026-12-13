import { revalidatePath } from "next/cache";
import { currentMember } from "@/lib/auth";
import { q } from "@/lib/db";
import { invalidReason, type RunSummary } from "@/lib/distances";

export async function POST(request: Request) {
  // Solo peticiones del propio sitio.
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) {
    return Response.json({ error: "Origen no permitido" }, { status: 403 });
  }
  const me = await currentMember();
  if (!me) return Response.json({ error: "Tu sesión terminó. Vuelve a entrar." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const runs: RunSummary[] = Array.isArray(body?.runs) ? body.runs : [];
  if (!runs.length || runs.length > 500) return Response.json({ error: "Envío no válido" }, { status: 400 });

  const valid = runs.filter((r) => !invalidReason(r));
  // Dos archivos con la misma hora de inicio son la misma actividad.
  const unique = [...new Map(valid.map((r) => [new Date(r.start).toISOString(), r])).entries()];

  if (unique.length) {
    const params: unknown[] = [];
    const tuples = unique.map(([start, r]) => {
      const values = [me.id, start, r.name.slice(0, 120), Math.round(r.meters), Math.round(r.seconds),
        ...(["5", "10", "21", "42"] as const).map((k) => (r.bests[k] == null ? null : Math.round(r.bests[k]!)))];
      return `(${values.map((v) => `$${params.push(v)}`).join(",")})`;
    });
    await q(
      `insert into runs (member_id, started_at, name, meters, seconds, best_5, best_10, best_21, best_42)
       values ${tuples.join(",")}
       on conflict (member_id, started_at) do update set
         name = excluded.name, meters = excluded.meters, seconds = excluded.seconds,
         best_5 = excluded.best_5, best_10 = excluded.best_10, best_21 = excluded.best_21, best_42 = excluded.best_42`,
      params,
    );
    revalidatePath("/", "layout");
  }
  return Response.json({ saved: unique.length, rejected: runs.length - valid.length });
}
