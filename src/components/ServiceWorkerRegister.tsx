"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { toast } from "sonner";

export function ServiceWorkerRegister() {
  const pathname = usePathname();
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Service Worker registration failed silently
      });
    }
  }, []);

  useEffect(() => {
    if (pathname !== "/" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.ready.then((registration) => {
      registration.active?.postMessage({ type: "CACHE_HOME" });
    }).catch(() => {});
  }, [pathname]);

  useEffect(() => {
    const currentRelease = process.env.NEXT_PUBLIC_APP_RELEASE;
    if (!currentRelease || !window.matchMedia("(display-mode: standalone)").matches) return;

    const controller = new AbortController();
    const { signal } = controller;
    let checking = false;

    async function checkForUpdate() {
      if (checking || !navigator.onLine || document.visibilityState !== "visible") return;
      checking = true;

      try {
        const response = await fetch("/sw.js", {
          method: "HEAD", cache: "no-store", credentials: "omit", signal,
        });
        const release = response.headers.get("X-App-Release");
        if (signal.aborted || !response.ok || !release || release === currentRelease) return;

        toast("アプリを更新できます", {
          id: "pwa-update",
          duration: Infinity,
          closeButton: true,
          action: { label: "更新する", onClick: () => window.location.reload() },
        });
      } catch {
        // The next foreground or online event can check again.
      } finally {
        checking = false;
      }
    }

    document.addEventListener("visibilitychange", checkForUpdate, { signal });
    window.addEventListener("pageshow", checkForUpdate, { signal });
    window.addEventListener("online", checkForUpdate, { signal });
    void checkForUpdate();
    return () => controller.abort();
  }, []);

  return null;
}
