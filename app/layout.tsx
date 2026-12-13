import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import "@fontsource/jost/400.css";
import "@fontsource/jost/600.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "./globals.css";
import { currentMember } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Nomada Run Crew",
  description: "Ranking de 5K, 10K, 21K, 42K y salidas más largas del crew.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const me = await currentMember();
  return (
    <html lang="es-MX">
      <body className="font-sans antialiased">
        <header className="border-b border-linea">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-5">
            <Link href="/" aria-label="Nomada Run Crew, ir al ranking">
              <Image src="/logo.png" alt="Nomada" width={1600} height={242} priority className="h-auto w-36 sm:w-52" />
            </Link>
            <nav className="flex gap-4 text-sm sm:text-base">
              {me ? (
                <>
                  <Link href="/subir" className="enlace">Subir marcas</Link>
                  <Link href="/cuenta" className="enlace">Mi cuenta</Link>
                </>
              ) : (
                <Link href="/ingresar" className="enlace">Entrar o unirme</Link>
              )}
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-4xl px-4 py-8">{children}</main>
        <footer className="mx-auto flex max-w-4xl justify-between gap-4 border-t border-linea px-4 py-6 text-sm text-niebla">
          <p>Nomada Run Crew</p>
          <Link href="/privacidad" className="enlace">Privacidad</Link>
        </footer>
      </body>
    </html>
  );
}
