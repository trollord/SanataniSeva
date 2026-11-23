import { NextRequest, NextResponse } from "next/server";
import {
  isBot,
  isUntrackedPath,
  recordEvent,
  referrerHost,
  setVisitorCookie,
  visitorOf,
} from "@/lib/analytics";

// Beacon from <PageTracker /> and the newspaper viewer. Always answers 204,
// even for input it ignores: a beacon has nobody to report an error to.
export async function POST(req: NextRequest) {
  const res = new NextResponse(null, { status: 204 });
  if (isBot(req)) return res;

  const body = await req.json().catch(() => null);
  const path = typeof body?.path === "string" ? body.path.split(/[?#]/)[0] : "";
  if (!path.startsWith("/") || isUntrackedPath(path)) return res;

  const type = body?.type === "READ" ? "READ" : "PAGEVIEW";
  const refId = type === "READ" && typeof body?.refId === "string" ? body.refId.slice(0, 40) : undefined;
  if (type === "READ" && !refId) return res;

  const visitor = visitorOf(req);
  if (visitor.isNew) setVisitorCookie(res, visitor.id);

  recordEvent(req, visitor.id, {
    type,
    path,
    refId,
    // Only the first page of a visit carries a referrer, so "where visitors
    // come from" counts visits rather than every page they then click through.
    referrer:
      type === "PAGEVIEW" && body?.landing === true
        ? referrerHost(body.referrer, req.headers.get("host"))
        : null,
  });
  return res;
}
