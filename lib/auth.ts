import "server-only";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { q } from "./db";

const COOKIE = "nomada_session";
const DAYS = 60;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 16) return s;
  if (process.env.VERCEL) throw new Error("Falta SESSION_SECRET (mínimo 16 caracteres).");
  return "solo-para-desarrollo-local";
}

const sign = (v: string) => createHmac("sha256", secret()).update(v).digest("base64url");

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("base64url");
  return `${salt}.${scryptSync(password, salt, 32).toString("base64url")}`;
}

export function checkPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(".");
  return safeEqual(scryptSync(password, salt, 32).toString("base64url"), hash);
}

export async function startSession(memberId: number) {
  const value = `${memberId}.${Date.now() + DAYS * 86_400_000}`;
  (await cookies()).set(COOKIE, `${value}.${sign(value)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.VERCEL === "1",
    maxAge: DAYS * 86_400,
    path: "/",
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export type Member = { id: number; name: string; email: string; gender: string; birth_year: number; isAdmin: boolean };

export async function currentMember(): Promise<Member | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [id, expires, mac] = raw.split(".");
  if (!mac || !safeEqual(mac, sign(`${id}.${expires}`)) || Number(expires) < Date.now()) return null;
  const [m] = await q<Omit<Member, "isAdmin">>(
    "select id, name, email, gender, birth_year from members where id = $1",
    [Number(id)],
  );
  if (!m) return null;
  const admins = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase());
  return { ...m, isAdmin: admins.includes(m.email) };
}
