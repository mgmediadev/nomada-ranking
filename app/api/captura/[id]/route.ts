import { currentMember } from "@/lib/auth";
import { q } from "@/lib/db";

/** Comprobante: solo lo ven su dueño y los administradores. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await currentMember();
  const id = Number((await params).id);
  if (!me || !Number.isInteger(id) || (!me.isAdmin && me.id !== id)) return new Response(null, { status: 404 });
  const [row] = await q<{ image: Uint8Array }>("select image from captures where member_id = $1", [id]);
  if (!row) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(row.image), {
    headers: { "content-type": "image/jpeg", "cache-control": "private, no-store", "x-content-type-options": "nosniff" },
  });
}
