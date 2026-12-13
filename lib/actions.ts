"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkPassword, currentMember, endSession, hashPassword, safeEqual, startSession } from "./auth";
import { q } from "./db";
import { validBirthYear } from "./categories";

export type FormState = { error?: string; name?: string; email?: string; gender?: string; birthYear?: string };

const field = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function register(_: FormState, form: FormData): Promise<FormState> {
  const name = field(form, "name");
  const email = field(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  const gender = field(form, "gender");
  const birthYear = field(form, "birthYear");
  const back = { name, email, gender, birthYear };
  const clubCode = process.env.CLUB_CODE ?? (process.env.VERCEL ? "" : "nomada");

  if (!clubCode) return { ...back, error: "El registro está cerrado: falta configurar el código del crew (CLUB_CODE)." };
  if (!safeEqual(field(form, "code"), clubCode)) return { ...back, error: "El código del crew no es correcto. Pídelo a un administrador." };
  if (name.length < 2 || name.length > 60) return { ...back, error: "Escribe tu nombre (de 2 a 60 letras)." };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ...back, error: "Revisa tu correo." };
  if (password.length < 8) return { ...back, error: "La contraseña necesita al menos 8 caracteres." };
  if (gender !== "h" && gender !== "m") return { ...back, error: "Elige tu categoría: hombre o mujer." };
  if (!validBirthYear(Number(birthYear))) return { ...back, error: "Revisa tu año de nacimiento (4 cifras)." };
  if (!form.get("consent")) return { ...back, error: "Para participar, acepta que tus marcas se muestren en el ranking." };

  const [created] = await q<{ id: number }>(
    "insert into members (name, email, password_hash, gender, birth_year) values ($1, $2, $3, $4, $5) on conflict (email) do nothing returning id",
    [name, email, hashPassword(password), gender, Number(birthYear)],
  );
  if (!created) return { ...back, error: "Ese correo ya tiene cuenta. Usa la opción de entrar." };
  await startSession(created.id);
  redirect("/subir");
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const email = field(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  const [m] = await q<{ id: number; password_hash: string; locked: boolean }>(
    "select id, password_hash, coalesce(locked_until > now(), false) as locked from members where email = $1",
    [email],
  );
  if (m?.locked) return { email, error: "Demasiados intentos. Espera 15 minutos." };
  if (!m || !checkPassword(password, m.password_hash)) {
    if (m) {
      await q(
        `update members set
           locked_until = case when failed_logins >= 7 then now() + interval '15 minutes' else locked_until end,
           failed_logins = case when failed_logins >= 7 then 0 else failed_logins + 1 end
         where id = $1`,
        [m.id],
      );
    }
    return { email, error: "Correo o contraseña incorrectos." };
  }
  await q("update members set failed_logins = 0, locked_until = null where id = $1", [m.id]);
  await startSession(m.id);
  redirect("/subir");
}

export async function logout() {
  await endSession();
  redirect("/");
}

export async function updateCategory(form: FormData) {
  const me = await currentMember();
  if (!me) redirect("/ingresar");
  const gender = field(form, "gender");
  const birthYear = Number(field(form, "birthYear"));
  if ((gender !== "h" && gender !== "m") || !validBirthYear(birthYear)) return;
  await q("update members set gender = $1, birth_year = $2 where id = $3", [gender, birthYear, me.id]);
  revalidatePath("/", "layout");
}

export async function deleteRun(form: FormData) {
  const me = await currentMember();
  if (!me) redirect("/ingresar");
  const id = Number(form.get("id"));
  if (me.isAdmin) await q("delete from runs where id = $1", [id]);
  else await q("delete from runs where id = $1 and member_id = $2", [id, me.id]);
  revalidatePath("/", "layout");
}

export async function deleteMarks(form: FormData) {
  const me = await currentMember();
  if (!me) redirect("/ingresar");
  const id = me.isAdmin ? Number(form.get("id")) : me.id;
  await q("delete from marks where member_id = $1", [id]);
  await q("delete from captures where member_id = $1", [id]);
  revalidatePath("/", "layout");
}

export async function deleteAccount(form: FormData) {
  const me = await currentMember();
  if (!me) redirect("/ingresar");
  if (form.get("confirm") !== "on") return;
  await q("delete from members where id = $1", [me.id]);
  await endSession();
  redirect("/?borrada=1");
}

export async function removeMember(form: FormData) {
  const me = await currentMember();
  if (!me?.isAdmin) redirect("/");
  const id = Number(form.get("id"));
  if (id !== me.id && form.get("confirm") === "on") await q("delete from members where id = $1", [id]);
  revalidatePath("/", "layout");
}
