// @vitest-environment node
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const source = readFileSync(`${process.cwd()}/public/sw.js`, "utf8");

function worker() {
  const listeners = new Map<string, (event: unknown) => void>();
  const staleResponse = new Response("old image");
  const match = vi.fn().mockResolvedValue(staleResponse);
  const put = vi.fn().mockResolvedValue(undefined);
  const fetch = vi.fn();
  runInNewContext(source, {
    self: {
      location: { origin: "https://app.example" },
      addEventListener: (name: string, listener: (event: unknown) => void) => listeners.set(name, listener),
    },
    caches: { match, open: vi.fn().mockResolvedValue({ put }) },
    fetch, URL,
  });
  const respondWith = vi.fn();
  const waitUntil = vi.fn();
  function request(path: string, isNavigation = false) {
    const request = new Request(`https://app.example${path}`);
    if (isNavigation) Object.defineProperty(request, "mode", { value: "navigate" });
    listeners.get("fetch")?.({ request, respondWith, waitUntil });
  }
  return { request, respondWith, waitUntil, match, put, fetch, staleResponse };
}

describe("service worker installation assets", () => {
  it.each([
    "/manifest.json",
    "/manifest.json?v=4",
    "/icon-192x192.png?v=4",
    "/icon-512x512.png?v=4",
    "/icon-maskable-192x192.png?v=3",
    "/icon-maskable-512x512.png?v=3",
    "/icon-maskable-192x192.png?v=5",
    "/icon-maskable-512x512.png?v=5",
    "/icon-badge.png?v=3",
    "/apple-touch-icon.png?v=3",
    "/favicon.png?v=4",
    "/favicon.ico",
  ])("lets HTTP revalidate %s even when the worker has a stale image", (path) => {
    const sw = worker();
    sw.request(path);
    expect(sw.respondWith).not.toHaveBeenCalled();
    expect(sw.match).not.toHaveBeenCalled();
    expect(sw.fetch).not.toHaveBeenCalled();
  });

  it.each(["/_next/static/chunks/app.js", "/notification-avatars/cat.png?v=1"])
    ("still serves cached app resources offline: %s", async (path) => {
      const sw = worker();
      sw.request(path);
      expect(sw.respondWith).toHaveBeenCalledOnce();
      expect(await sw.respondWith.mock.calls[0]?.[0]).toBe(sw.staleResponse);
      expect(sw.fetch).not.toHaveBeenCalled();
    });

  it("fetches and stores the current home document when the PWA is reopened online", async () => {
    const sw = worker();
    const current = new Response("current home");
    sw.fetch.mockResolvedValue(current);
    sw.request("/", true);

    expect(sw.fetch).toHaveBeenCalledWith(expect.objectContaining({ mode: "navigate" }), { cache: "reload" });
    expect(await sw.respondWith.mock.calls[0]?.[0]).toBe(current);
    await sw.waitUntil.mock.calls[0]?.[0];
    expect(sw.put).toHaveBeenCalledWith("/", expect.any(Response));
    expect(await sw.put.mock.calls[0]?.[1].text()).toBe("current home");
    expect(sw.match).not.toHaveBeenCalled();
  });

  it("still serves the saved home document when reopening offline", async () => {
    const sw = worker();
    sw.fetch.mockRejectedValue(new TypeError("Network unavailable"));
    sw.request("/", true);

    expect(await sw.respondWith.mock.calls[0]?.[0]).toBe(sw.staleResponse);
    expect(sw.match).toHaveBeenCalledWith("/");
    expect(sw.put).not.toHaveBeenCalled();
  });
});
