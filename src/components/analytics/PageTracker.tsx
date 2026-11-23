"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** Fire-and-forget POST to /api/track that survives the page being closed. */
export function beacon(data: Record<string, unknown>) {
  const body = JSON.stringify({ path: window.location.pathname, ...data });
  if (navigator.sendBeacon?.(`/api/track`, new Blob([body], { type: "application/json" }))) return;
  fetch("/api/track", { method: "POST", body, keepalive: true }).catch(() => {});
}

/** One page view per route change. Admin and dashboard are skipped server-side too. */
export default function PageTracker() {
  const pathname = usePathname();
  const last = useRef<string | null>(null);

  useEffect(() => {
    // Strict mode runs effects twice in dev; one route is one view.
    if (!pathname || last.current === pathname) return;
    const landing = last.current === null;
    last.current = pathname;
    if (/^\/(admin|dashboard)(\/|$)/.test(pathname)) return;
    beacon({ type: "PAGEVIEW", landing, referrer: landing ? document.referrer : undefined });
  }, [pathname]);

  return null;
}
