/**
 * Protects Alfred's API from cross-site requests (CSRF).
 *
 * Without this, any web page open in the same browser could quietly POST to
 * http://localhost:3000/api/... and approve actions or reset the data.
 * Browsers label every request with Sec-Fetch-Site and (for POSTs) Origin, and
 * a page on another site cannot fake either. Requests with neither header come
 * from tools on this computer (curl, scripts, the desktop launcher) and are allowed.
 *
 * Note: the dev server also listens on your local network. Before Alfred holds
 * real data, add sign-in and bind the server to 127.0.0.1 (see docs/ROADMAP.md).
 */

export function isCrossSiteRequest(headers: Headers): boolean {
  const site = headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return true;
  const origin = headers.get("origin");
  if (!origin) return false;
  let originHost: string | null = null;
  try {
    originHost = new URL(origin).host;
  } catch {
    return true;
  }
  return originHost !== headers.get("host");
}

/**
 * Returns an error response if the request must be refused, otherwise null.
 * `json: true` also requires a JSON body, which browsers can't send cross-site
 * without a CORS pre-flight that Alfred never approves.
 */
export function rejectUnsafeRequest(request: Request, { json = false }: { json?: boolean } = {}): Response | null {
  if (isCrossSiteRequest(request.headers)) {
    return Response.json({ ok: false, error: "Requests from other websites are not allowed." }, { status: 403 });
  }
  if (json && !(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
    return Response.json({ ok: false, error: "Send the request as JSON (Content-Type: application/json)." }, { status: 415 });
  }
  return null;
}
