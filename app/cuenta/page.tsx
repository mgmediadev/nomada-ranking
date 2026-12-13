import { redirect } from "next/navigation";
import { currentMember } from "@/lib/auth";
import { deleteAccount, deleteMarks, deleteRun, logout, removeMember, updateCategory } from "@/lib/actions";
import { q } from "@/lib/db";
import { DISTANCES } from "@/lib/distances";
import { GENDERS, ageGroupFor } from "@/lib/categories";
import { date, duration, km } from "@/lib/format";

type Run = { id: number; member: string; name: string; meters: number; seconds: number; started_at: Date };

export default async function Page() {
  const me = await currentMember();
  if (!me) redirect("/ingresar");
  const runs = await q<Run>(
    `select r.id, m.name as member, r.name, r.meters, r.seconds, r.started_at
     from runs r join members m on m.id = r.member_id
     where ($1::boolean or r.member_id = $2) order by r.started_at desc limit 100`,
    [me.isAdmin, me.id],
  );
  const captures = await q<{ member_id: number; member: string; uploaded_at: Date; marks: string }>(
    `select c.member_id, m.name as member, c.uploaded_at,
       (select string_agg(k.distance || ':' || k.seconds, ',' order by k.seconds) from marks k where k.member_id = c.member_id) as marks
     from captures c join members m on m.id = c.member_id
     where ($1::boolean or c.member_id = $2) order by c.uploaded_at desc`,
    [me.isAdmin, me.id],
  );
  const describe = (marks: string) =>
    marks.split(",").map((x) => {
      const [key, seconds] = x.split(":");
      return `${DISTANCES.find((d) => d.key === key)?.label} ${duration(Number(seconds))}`;
    }).join(" | ");
  const members = me.isAdmin ? await q<{ id: number; name: string; email: string }>("select id, name, email from members order by name") : [];

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-3xl font-semibold">{me.name}</h1>
        <form action={logout}><button className="enlace">Cerrar sesión</button></form>
      </div>

      <section className="mt-6">
        <h2 className="text-xl font-semibold">Mi categoría</h2>
        <p className="text-niebla">Hoy compites en {GENDERS.find((g) => g.key === me.gender)?.label.toLowerCase()}, {ageGroupFor(me.birth_year).label.toLowerCase()} años.</p>
        <form action={updateCategory} className="mt-3 flex flex-wrap items-end gap-4">
          <label className="block w-36">Categoría
            <select className="campo" name="gender" defaultValue={me.gender}>
              {GENDERS.map((g) => <option key={g.key} value={g.key}>{g.singular}</option>)}
            </select>
          </label>
          <label className="block w-36">Año de nacimiento
            <input className="campo" name="birthYear" inputMode="numeric" pattern="(19|20)[0-9]{2}" maxLength={4} required defaultValue={me.birth_year} />
          </label>
          <button className="boton">Guardar categoría</button>
        </form>
      </section>

      {captures.length > 0 && (
        <>
          <h2 className="mt-8 text-xl font-semibold">{me.isAdmin ? "Capturas del crew" : "Mi captura"}</h2>
          <ul className="mt-2">
            {captures.map((c) => (
              <li key={c.member_id} className="flex flex-wrap items-center justify-between gap-3 border-b border-linea py-3">
                <div className="min-w-0">
                  <p>{c.member}, {date(c.uploaded_at)}</p>
                  <p className="text-sm text-niebla">{c.marks && describe(c.marks)}</p>
                </div>
                <div className="flex gap-4 text-sm">
                  <a className="enlace" href={`/api/captura/${c.member_id}`} target="_blank">Ver imagen</a>
                  <form action={deleteMarks}>
                    <input type="hidden" name="id" value={c.member_id} />
                    <button className="enlace">Quitar marcas</button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className="mt-8 text-xl font-semibold">{me.isAdmin ? "Carreras recientes del crew" : "Mis carreras recientes"}</h2>
      {runs.length === 0 && <p className="mt-2 text-niebla">Aún no hay carreras. Súbelas en “Subir marcas”.</p>}
      <ul className="mt-2">
        {runs.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-3 border-b border-linea py-3">
            <div className="min-w-0">
              <p className="truncate">{me.isAdmin ? `${r.member}: ` : ""}{r.name}</p>
              <p className="text-sm text-niebla">{date(r.started_at)}, {km(r.meters)} km en {duration(r.seconds)}</p>
            </div>
            <form action={deleteRun}>
              <input type="hidden" name="id" value={r.id} />
              <button className="enlace text-sm" aria-label={`Quitar ${r.name}`}>Quitar</button>
            </form>
          </li>
        ))}
      </ul>

      {me.isAdmin && (
        <>
          <h2 className="mt-10 text-xl font-semibold">Miembros ({members.length})</h2>
          <ul className="mt-2">
            {members.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-linea py-3">
                <p className="min-w-0 break-words">{m.name} <span className="text-niebla">{m.email}</span></p>
                {m.id !== me.id && (
                  <form action={removeMember} className="flex items-center gap-3 text-sm">
                    <input type="hidden" name="id" value={m.id} />
                    <label className="flex items-center gap-2"><input type="checkbox" name="confirm" required />Confirmar</label>
                    <button className="enlace">Dar de baja</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      <section className="mt-12 border border-linea p-5">
        <h2 className="text-xl font-semibold">Borrar mi cuenta</h2>
        <p className="mt-1 text-niebla">Se eliminan tu cuenta y todas tus carreras. No se puede deshacer.</p>
        <form action={deleteAccount} className="mt-4 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2"><input type="checkbox" name="confirm" required />Entiendo</label>
          <button className="boton">Borrar mi cuenta</button>
        </form>
      </section>
    </>
  );
}
