import { redirect } from "next/navigation";
import CaptureUpload from "@/components/CaptureUpload";
import Uploader from "@/components/Uploader";
import { currentMember } from "@/lib/auth";

export default async function Page() {
  if (!(await currentMember())) redirect("/ingresar");
  return (
    <>
      <h1 className="text-3xl font-semibold">Subir tus marcas</h1>
      <ol className="my-5 list-decimal space-y-1 pl-5 text-niebla">
        <li>En la app de Strava abre “Estadísticas”, en la pestaña de correr.</li>
        <li>Desliza hasta que se vean 5 km, 10 km, media maratón y maratón, y toma una captura.</li>
        <li>Súbela aquí. Los tiempos se leen de la imagen y no se pueden editar.</li>
      </ol>
      <CaptureUpload />
      <p className="mt-3 text-sm text-niebla">La captura se guarda como comprobante; solo la ven tú y los administradores.</p>

      <h2 className="mb-2 mt-14 text-2xl font-semibold">Opcional: archivos de actividad</h2>
      <p className="mb-5 text-niebla">Dan marcas verificadas (✓) y te incluyen en “Mayor distancia” y en el ranking del año.</p>
      <Uploader />
      <div className="mt-10 grid gap-8 sm:grid-cols-2">
        <section>
          <h2 className="text-xl font-semibold">La primera vez: todo tu historial</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-niebla">
            <li>Entra a <a className="enlace" href="https://www.strava.com/account" target="_blank" rel="noreferrer">tu cuenta en strava.com</a>.</li>
            <li>Busca “Descargar o eliminar tu cuenta” y pulsa “Comenzar”.</li>
            <li>En el paso de descarga, pulsa “Solicitar tu archivo”. No pulses la opción de eliminar la cuenta.</li>
            <li>Strava te envía un correo con el ZIP. Súbelo aquí sin descomprimirlo.</li>
          </ol>
        </section>
        <section>
          <h2 className="text-xl font-semibold">Después de un PR: una sola actividad</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-niebla">
            <li>Abre la actividad en strava.com desde un navegador.</li>
            <li>En el menú de tres puntos, elige “Exportar original” o “Exportar GPX”.</li>
            <li>Sube el archivo aquí. El ranking cambia al instante.</li>
          </ol>
        </section>
      </div>
      <p className="mt-8 text-sm text-niebla">El archivo de actividad se lee en tu propio dispositivo. Solo se envían nombre, fecha, distancia y tiempos de tus carreras: nada de mapas, ubicación ni pulso.</p>
    </>
  );
}
