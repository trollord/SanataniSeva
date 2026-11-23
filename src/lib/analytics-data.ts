import { prisma } from "@/lib/prisma";

// Dashboard queries over AnalyticsEvent (see src/lib/analytics.ts). Days are
// Indian days: createdAt is stored in UTC, and a UTC day would roll over at
// 05:30 IST and split one evening's traffic across two bars.

export const TRAFFIC_RANGES = [7, 30, 90, "all"] as const;
export type TrafficRange = (typeof TRAFFIC_RANGES)[number];

const IST_OFFSET_MS = 330 * 60_000;

export function parseRange(raw: string | undefined): TrafficRange {
  if (raw === "all") return "all";
  const n = Number(raw);
  return (TRAFFIC_RANGES as readonly unknown[]).includes(n) ? (n as TrafficRange) : 30;
}

/** IST days from the first recorded event through today; at least 1. */
async function daysSinceFirstEvent() {
  const first = await prisma.analyticsEvent.findFirst({
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
  });
  if (!first) return 1;
  const istDay = (ms: number) => Math.floor((ms + IST_OFFSET_MS) / 86_400_000);
  return istDay(Date.now()) - istDay(first.createdAt.getTime()) + 1;
}

/** Midnight IST, `days - 1` days ago, as a UTC instant: the window includes today. */
function windowStart(days: number) {
  const istNow = Date.now() + IST_OFFSET_MS;
  const istMidnight = istNow - (istNow % 86_400_000);
  return new Date(istMidnight - (days - 1) * 86_400_000 - IST_OFFSET_MS);
}

// Hosts that appear under many names, folded into one row a person recognises.
// Android WhatsApp usually sends no referrer at all, so most WhatsApp shares
// land in "Direct"; that is a browser limit, not something to fix here.
const SOURCE_LABELS: [RegExp, string][] = [
  [/^direct$/, "Direct"],
  [/(^|\.)google\./, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/whatsapp|^wa\.me$|^l\.wl\.co$/, "WhatsApp"],
  [/facebook\.com$|^fb\.me$/, "Facebook"],
  [/instagram\.com$/, "Instagram"],
  [/^t\.co$|(^|\.)x\.com$|twitter\.com$/, "X (Twitter)"],
  [/youtube\.com$/, "YouTube"],
  [/linkedin\.com$|^lnkd\.in$/, "LinkedIn"],
  [/chatgpt\.com$|openai\.com$|perplexity\.ai$|claude\.ai$/, "AI assistants"],
];

function sourceLabel(host: string) {
  return SOURCE_LABELS.find(([re]) => re.test(host))?.[1] ?? host;
}

export async function getTraffic(range: TrafficRange) {
  // "All time" is just a window that opens on the first recorded day, so
  // every query below stays the same.
  const days = range === "all" ? await daysSinceFirstEvent() : range;
  const since = windowStart(days);

  const [visitorRows, byType, dailyRows, topPages, referrerRows, deviceRows, editions] =
    await Promise.all([
      // Returning: seen before the window, or on two or more days within it.
      prisma.$queryRaw<{ visitors: number; returning: number }[]>`
        WITH w AS (
          SELECT "visitorId",
            COUNT(DISTINCT date("createdAt" + interval '330 minutes')) AS days
          FROM "AnalyticsEvent"
          WHERE "createdAt" >= ${since}
          GROUP BY "visitorId"
        )
        SELECT COUNT(*)::int AS visitors,
          (COUNT(*) FILTER (
            WHERE days >= 2 OR EXISTS (
              SELECT 1 FROM "AnalyticsEvent" e
              WHERE e."visitorId" = w."visitorId" AND e."createdAt" < ${since}
            )
          ))::int AS returning
        FROM w
      `,
      prisma.analyticsEvent.groupBy({
        by: ["type"],
        where: { createdAt: { gte: since } },
        _count: { _all: true },
      }),
      prisma.$queryRaw<{ day: Date; visitors: number; views: number }[]>`
        SELECT date("createdAt" + interval '330 minutes') AS day,
          COUNT(DISTINCT "visitorId")::int AS visitors,
          (COUNT(*) FILTER (WHERE type = 'PAGEVIEW'))::int AS views
        FROM "AnalyticsEvent"
        WHERE "createdAt" >= ${since}
        GROUP BY 1
      `,
      prisma.$queryRaw<{ path: string; views: number; visitors: number }[]>`
        SELECT path, COUNT(*)::int AS views, COUNT(DISTINCT "visitorId")::int AS visitors
        FROM "AnalyticsEvent"
        WHERE type = 'PAGEVIEW' AND "createdAt" >= ${since}
        GROUP BY path
        ORDER BY views DESC
        LIMIT 10
      `,
      prisma.analyticsEvent.groupBy({
        by: ["referrer"],
        where: { type: "PAGEVIEW", createdAt: { gte: since }, referrer: { not: null } },
        _count: { _all: true },
        orderBy: { _count: { referrer: "desc" } },
        take: 50,
      }),
      prisma.$queryRaw<{ device: string; visitors: number }[]>`
        SELECT device, COUNT(DISTINCT "visitorId")::int AS visitors
        FROM "AnalyticsEvent"
        WHERE "createdAt" >= ${since}
        GROUP BY device
      `,
      prisma.$queryRaw<
        { id: string; title: string; date: Date; reads: number; downloads: number; readers: number }[]
      >`
        SELECT n.id, n.title, n.date,
          (COUNT(*) FILTER (WHERE e.type = 'READ'))::int AS reads,
          (COUNT(*) FILTER (WHERE e.type = 'DOWNLOAD'))::int AS downloads,
          COUNT(DISTINCT e."visitorId")::int AS readers
        FROM "AnalyticsEvent" e
        JOIN "Newsletter" n ON n.id = e."refId"
        WHERE e.type IN ('READ', 'DOWNLOAD') AND e."createdAt" >= ${since}
        GROUP BY n.id, n.title, n.date
        ORDER BY COUNT(*) DESC
        LIMIT 10
      `,
    ]);

  const count = (type: string) => byType.find((r) => r.type === type)?._count._all ?? 0;

  // Every day in the window gets a point, including days with no traffic.
  const byDay = new Map(
    dailyRows.map((r) => [new Date(r.day).toISOString().slice(0, 10), r])
  );
  const daily = Array.from({ length: days }, (_, i) => {
    const d = new Date(since.getTime() + IST_OFFSET_MS + i * 86_400_000);
    const row = byDay.get(d.toISOString().slice(0, 10));
    return {
      day: d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }),
      visitors: row?.visitors ?? 0,
      views: row?.views ?? 0,
    };
  });

  const sources = new Map<string, number>();
  for (const r of referrerRows) {
    const label = sourceLabel(r.referrer!);
    sources.set(label, (sources.get(label) ?? 0) + r._count._all);
  }

  const { visitors, returning } = visitorRows[0] ?? { visitors: 0, returning: 0 };

  return {
    visitors,
    returning,
    newVisitors: visitors - returning,
    pageViews: count("PAGEVIEW"),
    reads: count("READ"),
    downloads: count("DOWNLOAD"),
    daily,
    topPages,
    sources: [...sources]
      .map(([label, visits]) => ({ label, visits }))
      .sort((a, b) => b.visits - a.visits)
      .slice(0, 8),
    devices: deviceRows,
    editions,
  };
}
