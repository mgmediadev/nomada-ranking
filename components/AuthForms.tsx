"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { login, register, type FormState } from "@/lib/actions";
import { GENDERS } from "@/lib/categories";

export default function AuthForms() {
  const [joining, setJoining] = useState(false);
  const [loginState, loginAction, loggingIn] = useActionState<FormState, FormData>(login, {});
  const [joinState, joinAction, registering] = useActionState<FormState, FormData>(register, {});
  const state = joining ? joinState : loginState;

  return (
    <div className="max-w-sm">
      <h1 className="text-3xl font-semibold">{joining ? "Únete al ranking" : "Entrar"}</h1>
      <form key={String(joining)} action={joining ? joinAction : loginAction} className="mt-6 space-y-4">
        {joining && (
          <label className="block">Nombre como aparecerá en el ranking
            <input className="campo" name="name" required maxLength={60} autoComplete="name" defaultValue={state.name} />
          </label>
        )}
        {joining && (
          <div className="grid grid-cols-2 gap-4">
            <label className="block">Categoría
              <select className="campo" name="gender" required defaultValue={state.gender ?? ""}>
                <option value="" disabled>Elegir</option>
                {GENDERS.map((g) => <option key={g.key} value={g.key}>{g.singular}</option>)}
              </select>
            </label>
            <label className="block">Año de nacimiento
              <input className="campo" name="birthYear" required inputMode="numeric" pattern="(19|20)[0-9]{2}" maxLength={4}
                placeholder="1990" defaultValue={state.birthYear} />
            </label>
          </div>
        )}
        <label className="block">Correo
          <input className="campo" name="email" type="email" required autoComplete="email" defaultValue={state.email} />
        </label>
        <label className="block">Contraseña
          <input className="campo" name="password" type="password" required minLength={joining ? 8 : undefined}
            autoComplete={joining ? "new-password" : "current-password"} />
        </label>
        {joining && (
          <>
            <label className="block">Código del crew
              <input className="campo" name="code" required />
            </label>
            <label className="flex gap-3 text-sm text-niebla">
              <input type="checkbox" name="consent" required className="mt-1 size-4 accent-white" />
              <span>Acepto que mi nombre mi categoría y mis carreras (nombre, fecha, distancia y tiempo) se muestren públicamente en este sitio, según el <Link href="/privacidad" className="enlace">aviso de privacidad</Link>.</span>
            </label>
          </>
        )}
        {state.error && <p role="alert" className="border-l-4 border-reflejante pl-3">{state.error}</p>}
        <button className="boton w-full" disabled={loggingIn || registering}>{joining ? "Crear mi cuenta" : "Entrar"}</button>
      </form>
      <button onClick={() => setJoining(!joining)} className="enlace mt-5">
        {joining ? "Ya tengo cuenta" : "Soy nuevo en el ranking"}
      </button>
    </div>
  );
}
