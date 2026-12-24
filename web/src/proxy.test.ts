import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

function request(path: string, host: string) {
  return new NextRequest(`http://${host}${path}`, { headers: { host } });
}

describe("admin host proxy", () => {
  it("blocks admin APIs on the public site and leaves /admin to the not-found page", () => {
    expect(proxy(request("/api/admin/session", "uabc.app")).status).toBe(404);
    expect(proxy(request("/api/admin/restaurants", "localhost")).status).toBe(404);
    expect(proxy(request("/admin", "uabc.app")).status).not.toBe(404);
    expect(proxy(request("/", "uabc.app")).status).not.toBe(404);
  });

  it("rewrites admin.uabc.app into the console and strips /admin bookmarks", () => {
    const home = proxy(request("/", "admin.uabc.app"));
    expect(home.headers.get("x-middleware-rewrite") ?? home.headers.get("location") ?? "").toContain("/admin");
    const map = proxy(request("/restaurantes", "admin.localhost"));
    expect(map.headers.get("x-middleware-rewrite") ?? "").toContain("/admin/restaurantes");
    const leftover = proxy(request("/admin", "admin.uabc.app"));
    expect(leftover.status).toBe(307);
    expect(leftover.headers.get("location")).toMatch(/\/$/);
  });
});
