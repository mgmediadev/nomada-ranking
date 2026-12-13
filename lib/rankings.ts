import "server-only";
import { q } from "./db";
import type { DistanceKey } from "./distances";
import { AGE_GROUPS, currentYear } from "./categories";

export type Row = {
  id: number; member_id: number; member: string; name: string;
  meters: number; seconds: number; time: number; started_at: Date; source?: "archivo" | "captura";
};

export type Filters = { year: number | null; gender: "h" | "m" | null; age: (typeof AGE_GROUPS)[number] | null };

// Los años se cortan en horario de Hermosillo.
const WHERE = `($1::int is null or extract(year from r.started_at at time zone 'America/Hermosillo') = $1::int)
  and ($2::text is null or m.gender = $2::text)
  and ($3::int is null or m.birth_year between $3::int and $4::int)`;
const COLUMNS = `r.id, r.member_id, m.name as member, r.name, r.meters, r.seconds, r.started_at`;

const params = ({ year, gender, age }: Filters) => [
  year, gender, age ? currentYear() - age.max : null, age ? currentYear() - age.min : null,
];

/**
 * Mejor marca de cada corredor, venga de un archivo o de una captura.
 * Las capturas no traen fecha, así que solo cuentan en el histórico.
 */
export function bestByDistance(key: DistanceKey, filters: Filters) {
  const col = ({ "5": "best_5", "10": "best_10", "21": "best_21", "42": "best_42" } as const)[key];
  return q<Row>(
    `with candidates as (
       select r.id, r.member_id, r.name, r.started_at, r.${col} as time, 'archivo' as source
       from runs r
       where r.${col} is not null and ($1::int is null or extract(year from r.started_at at time zone 'America/Hermosillo') = $1::int)
       union all
       select -k.member_id as id, k.member_id, 'Captura de Strava' as name, k.updated_at as started_at, k.seconds as time, 'captura' as source
       from marks k where k.distance = '${key}' and $1::int is null
     )
     select * from (
       select distinct on (c.member_id) c.id, c.member_id, m.name as member, c.name, c.time, c.started_at, c.source
       from candidates c join members m on m.id = c.member_id
       where ($2::text is null or m.gender = $2::text) and ($3::int is null or m.birth_year between $3::int and $4::int)
       order by c.member_id, c.time, c.source
     ) x order by time, started_at`,
    params(filters),
  );
}

/** La salida más larga de cada corredor. */
export function longestRuns(filters: Filters) {
  return q<Row>(
    `select * from (
       select distinct on (r.member_id) ${COLUMNS}, r.seconds as time
       from runs r join members m on m.id = r.member_id
       where ${WHERE}
       order by r.member_id, r.meters desc, r.started_at
     ) x order by meters desc, started_at`,
    params(filters),
  );
}
