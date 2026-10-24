import { describe, expect, it } from "vitest";
import { isCrossSiteRequest, rejectUnsafeRequest } from "@/server/request-guard";

const req = (headers: Record<string, string>) => new Request("http://localhost:3000/api/commands", { method: "POST", headers, body: "{}" });

describe("API cross-site guard", () => {
  it("allows the app's own requests and local tools", () => {
    expect(isCrossSiteRequest(new Headers({ host: "localhost:3000", origin: "http://localhost:3000", "sec-fetch-site": "same-origin" }))).toBe(false);
    expect(isCrossSiteRequest(new Headers({ host: "localhost:3000" }))).toBe(false);
  });

  it("blocks requests from other websites", () => {
    expect(isCrossSiteRequest(new Headers({ host: "localhost:3000", "sec-fetch-site": "cross-site" }))).toBe(true);
    expect(isCrossSiteRequest(new Headers({ host: "localhost:3000", origin: "https://evil.example" }))).toBe(true);
    expect(isCrossSiteRequest(new Headers({ host: "localhost:3000", origin: "http://localhost:3001", "sec-fetch-site": "same-site" }))).toBe(true);
  });

  it("requires JSON for data-changing requests", () => {
    expect(rejectUnsafeRequest(req({ host: "localhost:3000", "content-type": "text/plain" }), { json: true })?.status).toBe(415);
    expect(rejectUnsafeRequest(req({ host: "localhost:3000", "content-type": "application/json" }), { json: true })).toBeNull();
  });
});
