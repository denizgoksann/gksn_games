import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { projectScope } from "@/lib/projects";
import { disposition } from "@/lib/files";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user || user.mustChangePassword) return new Response("Yetkisiz erişim.", { status: 401 });
  const { id } = await params;
  const file = await db.projectFile.findFirst({
    where: { id, project: projectScope(user) },
    select: { name: true, data: true, size: true },
  });
  if (!file) return new Response("Dosya bulunamadı.", { status: 404 });
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": disposition(file.name),
      "Content-Length": String(file.size),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "sandbox",
    },
  });
}
