import { after, type NextRequest, type NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// First-party analytics behind /admin/analytics. A visitor is a random id in
// an httpOnly cookie; nothing that identifies a person (IP, name, email) is
// stored, and the id is never joined to a User row.

export type AnalyticsEventType = "PAGEVIEW" | "READ" | "DOWNLOAD";

const VISITOR_COOKIE = "ss_vid";
const ONE_YEAR = 60 * 60 * 24 * 365;

// Crawlers, link unfurlers (WhatsApp, Slack…) and headless browsers. Missing
// a rare one only adds noise; the list is not meant to be exhaustive.
const BOT_UA =
  /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|preview|headless|lighthouse|curl|wget|python|axios|node-fetch/i;

/** Paths that are never counted: back office and the API itself. */
export function isUntrackedPath(path: string) {
  return /^\/(admin|dashboard|api)(\/|$)/.test(path);
}

export function isBot(req: NextRequest) {
  const ua = req.headers.get("user-agent");
  return !ua || BOT_UA.test(ua);
}

function deviceOf(req: NextRequest) {
  return /mobi|android|iphone|ipad/i.test(req.headers.get("user-agent") ?? "")
    ? "mobile"
    : "desktop";
}

/** The visitor's id, and whether it was just minted (so the caller must set it). */
export function visitorOf(req: NextRequest) {
  const existing = req.cookies.get(VISITOR_COOKIE)?.value;
  if (existing && /^[0-9a-f-]{36}$/.test(existing)) return { id: existing, isNew: false };
  return { id: crypto.randomUUID(), isNew: true };
}

export function setVisitorCookie(res: NextResponse, id: string) {
  res.cookies.set(VISITOR_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: ONE_YEAR,
    path: "/",
  });
}

/**
 * Logs one event after the response has been sent, so tracking never slows a
 * page down and a failed write never fails the request it rode in on.
 */
export function recordEvent(
  req: NextRequest,
  visitorId: string,
  event: { type: AnalyticsEventType; path: string; refId?: string; referrer?: string | null }
) {
  const device = deviceOf(req);
  after(() =>
    prisma.analyticsEvent
      .create({
        data: {
          type: event.type,
          visitorId,
          path: event.path.slice(0, 200),
          refId: event.refId,
          referrer: event.referrer ?? null,
          device,
        },
      })
      .catch((err) => console.error("[analytics] failed to record", event.type, err))
  );
}

/**
 * Reduces document.referrer to a host. An empty referrer means "direct":
 * typed, bookmarked, or opened from an app that strips it. Our own host gives
 * null: that is an internal link opened in a new tab, not a new arrival.
 */
export function referrerHost(raw: unknown, ownHost: string | null): string | null {
  if (typeof raw !== "string" || !raw) return "direct";
  try {
    const host = new URL(raw).hostname.replace(/^www\./, "");
    if (ownHost && host === ownHost.replace(/^www\./, "").split(":")[0]) return null;
    return host.slice(0, 100);
  } catch {
    return "direct";
  }
}
