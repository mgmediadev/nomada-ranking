import Link from "next/link";
import { DISTANCES } from "@/lib/distances";
import { bestByDistance, longestRuns, type Row } from "@/lib/rankings";
import { AGE_GROUPS, GENDERS, currentYear } from "@/lib/categories";
import { date, duration, km, pace } from "@/lib/format";

export const dynamic = "force-dynamic";

type Search = { d?: string; periodo?: string; genero?: string; edad?: string; borrada?: string };

export default async function Home({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const distance = DISTANCES.find((d) => d.key === sp.d) ?? (sp.d === "larga" ? null : DISTANCES[0]);
  const thisYear = currentYear();
  const year = sp.periodo === "anio" ? thisYear : null;
  const gender = GENDERS.find((g) => g.key === sp.genero)?.key ?? null;
  const age = AGE_GROUPS.find((g) => g.key === sp.edad) ?? null;
  const filters = { year, gender, age };
  const rows = distance ? await bestByDistance(distance.key, filters) : await longestRuns(filters);
  const [first, ...rest] = rows;

  const current = distance?.key ?? "larga";
  /** Enlace que conserva los filtros activos y cambia solo lo indicado. */
  const href = (change: Partial<Record<"d" | "periodo" | "genero" | "edad", string>>) => {
    const next = { d: current, periodo: year ? "anio" : "", genero: gender ?? "", edad: age?.key ?? "", ...change };
    return `/?${new URLSearchParams(Object.entries(next).filter(([, v]) => v))}`;
  };
  const filtered = year || gender || age;

  const chip = (label: string, to: string, active: boolean) => (
    <Link key={label} href={to} scroll={false} aria-current={active ? "true" : undefined}
      className="whitespace-nowrap px-3 py-1.5 text-niebla hover:text-white aria-[current=true]:bg-white aria-[current=true]:font-semibold aria-[current=true]:text-black">
      {label}
    </Link>
  );

  const origin = (r: Row) =>
    r.source === "captura" ? `Captura subida el ${date(r.started_at)}`
    : `${r.source === "archivo" ? "✓ " : ""}${r.name}, ${date(r.started_at)}`;
  const figure = (r: Row) => (distance ? duration(r.time) : km(r.meters));
  const detail = (r: Row) => (distance ? pace(r.time, distance.meters) : `${duration(r.seconds)}, ${pace(r.seconds, r.meters)}`);

  return (
    <>
      {sp.borrada && <p role="status" className="mb-6 border border-linea p-4">Tu cuenta y tus carreras se borraron.</p>}
      <h1 className="sr-only">Ranking de Nomada Run Crew</h1>

      <nav aria-label="Distancia" className="grid grid-cols-4 border-b border-linea font-crono">
        {DISTANCES.map((d) => (
          <Link key={d.key} href={href({ d: d.key })} aria-current={current === d.key ? "page" : undefined}
            className="-mb-px border-b-4 border-transparent pb-2 text-4xl font-bold text-niebla hover:text-white aria-[current=page]:border-reflejante aria-[current=page]:text-white sm:text-6xl">
            {d.label}
          </Link>
        ))}
      </nav>

      <div className="mt-4 space-y-2">
        <div className="flex flex-wrap items-center justify-end gap-3">
          {/* <Link href={href({ d: "larga" })} aria-current={current === "larga" ? "page" : undefined}
            className="border border-linea px-4 py-2 font-semibold hover:border-white aria-[current=page]:border-white aria-[current=page]:bg-white aria-[current=page]:text-black">
            Mayor distancia
          </Link> */}
          <nav aria-label="Periodo" className="flex">
            {chip("Histórico", href({ periodo: "" }), !year)}
            {chip(String(thisYear), href({ periodo: "anio" }), !!year)}
          </nav>
        </div>
        <nav aria-label="Categoría por género" className="flex flex-wrap">
          {chip("Todos", href({ genero: "" }), !gender)}
          {GENDERS.map((g) => chip(g.label, href({ genero: g.key }), gender === g.key))}
        </nav>
        <nav aria-label="Categoría por edad" className="flex flex-wrap">
          {chip("Todas las edades", href({ edad: "" }), !age)}
          {AGE_GROUPS.map((g) => chip(g.label, href({ edad: g.key }), age?.key === g.key))}
        </nav>
      </div>

      {!first ? (
        <div className="mt-10 border border-dashed border-linea p-8">
          <p className="text-xl">{distance ? `Nadie tiene todavía una marca de ${distance.label}` : "Todavía no hay salidas"}{filtered ? " con estos filtros" : ""}.</p>
          <p className="mt-2 text-niebla">El primer lugar está libre.</p>
          <Link href="/subir" className="boton mt-5">Subir mis marcas</Link>
        </div>
      ) : (
        <>
          {/* El líder se presenta como su número de competidor. */}
          <section aria-label="Primer lugar" className="relative mt-8 bg-white px-6 py-8 text-black sm:px-10">
            {["left-3 top-3", "right-3 top-3", "bottom-3 left-3", "bottom-3 right-3"].map((pos) => (
              <span key={pos} aria-hidden className={`absolute size-3 rounded-full bg-asfalto ${pos}`} />
            ))}
            <div className="flex items-baseline justify-between gap-4">
              <p className="min-w-0 truncate text-2xl font-semibold sm:text-3xl">{first.member}</p>
              <p className="bg-reflejante px-3 font-crono text-3xl font-bold">1º</p>
            </div>
            <p className="my-1 font-crono text-[6rem] font-bold leading-none tabular-nums sm:text-[10rem]">
              {figure(first)}
              {!distance && <span className="ml-2 text-4xl sm:text-6xl">km</span>}
            </p>
            <p>{detail(first)}</p>
            <p className="mt-1 break-words text-neutral-600">{origin(first)}</p>
          </section>

          {distance && <p className="mt-3 text-sm text-niebla">✓ marca calculada con el archivo de la actividad{year ? ". Las capturas no tienen fecha y solo cuentan en Histórico." : ""}</p>}

          <ol start={2} className="mt-2">
            {rest.map((r, i) => (
              <li key={r.id} className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-linea py-4">
                <span className="font-crono text-3xl font-semibold text-niebla">{i + 2}</span>
                <div>
                  <p className="truncate text-lg font-semibold">{r.member}</p>
                  <p className="truncate text-sm text-niebla">{origin(r)}</p>
                </div>
                <div className="text-right">
                  <p className="font-crono text-3xl font-bold tabular-nums sm:text-4xl">
                    {figure(r)}{!distance && <span className="ml-1 text-xl">km</span>}
                  </p>
                  <p className="text-sm text-niebla">
                    {distance ? `+${duration(r.time - first.time)}` : duration(r.seconds)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  );
}
