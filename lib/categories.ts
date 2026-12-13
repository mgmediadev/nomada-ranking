export const GENDERS = [
  { key: "h", label: "Hombres", singular: "Hombre" },
  { key: "m", label: "Mujeres", singular: "Mujer" },
] as const;

// Edad que se cumple en el año en curso, como en la mayoría de las carreras. Ajusta los rangos aquí.
export const AGE_GROUPS = [
  { key: "18-29", label: "Hasta 29", min: 0, max: 29 },
  { key: "30-39", label: "30 a 39", min: 30, max: 39 },
  { key: "40-49", label: "40 a 49", min: 40, max: 49 },
  { key: "50-59", label: "50 a 59", min: 50, max: 59 },
  { key: "60", label: "60 o más", min: 60, max: 200 },
] as const;

export const currentYear = () =>
  Number(new Intl.DateTimeFormat("en", { year: "numeric", timeZone: "America/Hermosillo" }).format(new Date()));

export const ageGroupFor = (birthYear: number) =>
  AGE_GROUPS.find((g) => currentYear() - birthYear >= g.min && currentYear() - birthYear <= g.max)!;

export const validBirthYear = (y: number) => Number.isInteger(y) && y >= 1930 && y <= currentYear() - 13;
