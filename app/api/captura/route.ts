import { revalidatePath } from "next/cache";
import { currentMember } from "@/lib/auth";
import { consistent, marksFromText, type Marks } from "@/lib/capture";
import { q } from "@/lib/db";
import { readCapture } from "@/lib/ocr";

export const runtime = "nodejs";
export const maxDuration = 60;

const fail = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return fail("Origen no permitido", 403);
  const me = await currentMember();
  if (!me) return fail("Tu sesión terminó. Vuelve a entrar.", 401);

  const file = (await request.formData().catch(() => null))?.get("image");
  if (!(file instanceof File) || !file.type.startsWith("image/")) return fail("Elige una imagen.");
  if (file.size > 4_000_000) return fail("La imagen pesa más de 4 MB. Toma la captura de nuevo.");

  let read: { text: string; copy: Buffer };
  try {
    read = await readCapture(Buffer.from(await file.arrayBuffer()));
  } catch (e) {
    console.error(e);
    return fail("No se pudo leer la imagen. Intenta de nuevo.", 500);
  }
  const found: Marks = marksFromText(read.text);
  if (!Object.keys(found).length) {
    return fail("No encontré marcas de 5K, 10K, medio maratón o maratón. Sube la captura de Estadísticas sin recortar los nombres ni los tiempos.", 422);
  }
  if (!consistent(found)) return fail("Los tiempos leídos no tienen sentido entre sí. Toma la captura de nuevo.", 422);

  for (const [distance, seconds] of Object.entries(found)) {
    await q(
      `insert into marks (member_id, distance, seconds) values ($1, $2, $3)
       on conflict (member_id, distance) do update set seconds = excluded.seconds, updated_at = now()`,
      [me.id, distance, seconds],
    );
  }
  await q(
    `insert into captures (member_id, image) values ($1, $2)
     on conflict (member_id) do update set image = excluded.image, uploaded_at = now()`,
    [me.id, read.copy],
  );
  revalidatePath("/", "layout");
  return Response.json({ marks: found });
}
