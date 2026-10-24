export const dynamic = "force-dynamic";

/** Lightweight "is Alfred running?" check, used by the desktop launcher. */
export function GET() {
  return Response.json({ ok: true, app: "alfred" });
}
