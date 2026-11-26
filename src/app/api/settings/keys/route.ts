import { rejectUnsafeRequest } from "@/server/request-guard";
import { SECRET_FIELDS, effectiveEnv, saveSecrets, secretsStatus } from "@/server/secrets";
import { ttsStatus } from "@/server/tts";

export const dynamic = "force-dynamic";

/** The editable fields and which are configured. Never reveals a key's value. */
export function GET(request: Request) {
  const refused = rejectUnsafeRequest(request);
  if (refused) return refused;
  return Response.json({ fields: SECRET_FIELDS, status: secretsStatus(), voice: ttsStatus(effectiveEnv()) });
}

/** Saves keys to the server-side store. A blank value removes that key. */
export async function POST(request: Request) {
  const refused = rejectUnsafeRequest(request, { json: true });
  if (refused) return refused;
  let values: unknown;
  try {
    ({ values } = (await request.json()) as { values?: unknown });
  } catch {
    return Response.json({ ok: false, error: "Request body must be JSON." }, { status: 400 });
  }
  if (!values || typeof values !== "object" || Array.isArray(values)) {
    return Response.json({ ok: false, error: "Send { values: { KEY: value } }." }, { status: 400 });
  }
  saveSecrets(values as Record<string, unknown>);
  return Response.json({ ok: true, status: secretsStatus(), voice: ttsStatus(effectiveEnv()) });
}
