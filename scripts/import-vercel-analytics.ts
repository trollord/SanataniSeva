/**
 * Back-fills AnalyticsEvent with page views from Vercel Web Analytics, so
 * /admin/analytics includes the traffic from before first-party tracking.
 *
 *   npx tsx scripts/import-vercel-analytics.ts [--until <ISO time>] [--dry-run]
 *
 * By default the import stops at the first first-party event. Preview
 * deployments share this database, so that event can predate production
 * tracking; pass --until with the production deploy time to fill the gap.
 *
 * Needs a logged-in Vercel CLI. Safe to re-run: each run replaces the imported
 * rows inside the window it fetches and leaves older imported days alone, so
 * running it again before Vercel's retention rolls on keeps the history.
 *
 * Limits of the source, which the imported rows inherit:
 * - Hobby plan: only the latest 31 days are readable.
 * - Vercel's visitor id is a hash that resets every day, so one person on two
 *   days is two visitors. Per-day visitor counts are exact; multi-day unique
 *   visitors are overstated, and no imported visitor can count as returning.
 * - Buckets are whole UTC hours. A row is stamped at its bucket start + 30 min,
 *   so the 18:00 UTC bucket (23:30-00:30 IST) lands on the next IST day.
 * - Vercel has no newspaper reads or downloads (custom events are Pro only).
 *
 * Imported visitor ids look like `vercel:<hash>:<YYYY-MM-DD>`, so they never
 * collide with ss_vid cookies and can be found or removed with a prefix match.
 */
import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const dryRun = process.argv.includes("--dry-run");
const untilArg = process.argv[process.argv.indexOf("--until") + 1];

const PROJECT = "sanataniseva";
const OWN_HOST = /(^|\.)sanataniseva\.com$/;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const IST_OFFSET_MS = 330 * 60_000;
// 31 days is the plan limit; one day short so the oldest bucket is never cut.
const LOOKBACK_DAYS = 30;

type Row = {
  timestamp: string;
  visitorId: string;
  requestPath: string;
  referrerHostname: string;
  deviceType: string;
  vercel_analytics_page_view_count_count: number;
};

function query(since: Date, until: Date, groupBy: string[]) {
  const args = [
    "metrics", "vercel.analytics.page_view.count",
    "-p", PROJECT, "-e", "production",
    "--since", since.toISOString(), "--until", until.toISOString(),
    "--granularity", "1h", "-n", "500", "--json",
    ...groupBy.flatMap((g) => ["--group-by", g]),
  ];
  const out = JSON.parse(execFileSync("vercel", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
  if (out.error) throw new Error(`vercel metrics: ${out.error.message}`);
  return out as { data: Row[]; summary: Record<string, number>[] };
}

const istDate = (ms: number) => new Date(ms + IST_OFFSET_MS).toISOString().slice(0, 10);

async function main() {
  // Stop where first-party tracking starts, so no visit is counted twice.
  const firstReal = await prisma.analyticsEvent.findFirst({
    where: { NOT: { visitorId: { startsWith: "vercel:" } } },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
  });
  const stop = process.argv.includes("--until")
    ? Math.min(Date.parse(untilArg), Date.now())
    : firstReal?.createdAt.getTime() ?? Date.now();
  if (Number.isNaN(stop)) throw new Error(`--until: not a date: ${untilArg}`);
  const until = new Date(Math.floor(stop / HOUR) * HOUR);
  const since = new Date(Math.ceil((Date.now() - LOOKBACK_DAYS * DAY) / HOUR) * HOUR);
  if (until <= since) return console.log("Nothing to import: tracking predates the Vercel window.");

  // One day per call keeps the buckets at one hour; longer ranges get coarser.
  const rows: Row[] = [];
  let expected = 0;
  for (let t = since.getTime(); t < until.getTime(); t += DAY) {
    const from = new Date(t);
    const to = new Date(Math.min(t + DAY, until.getTime()));
    // Vercel widens a window to whole buckets, so adjacent days can both return
    // the boundary hour; keep only buckets that start inside this chunk.
    const inChunk = (r: { timestamp: string }) => {
      const ts = new Date(r.timestamp).getTime();
      return ts >= from.getTime() && ts < to.getTime();
    };
    const res = query(from, to, ["visitorId", "requestPath", "referrerHostname", "deviceType"]);
    rows.push(...res.data.filter((r) => inChunk(r) && r.vercel_analytics_page_view_count_count > 0));
    expected += query(from, to, []).data
      .filter(inChunk)
      .reduce((a, r) => a + r.vercel_analytics_page_view_count_count, 0);
  }

  // Same exclusions as live tracking.
  const kept = rows.filter((r) => !/^\/(admin|dashboard|api)(\/|$)/.test(r.requestPath));
  const total = rows.reduce((a, r) => a + r.vercel_analytics_page_view_count_count, 0);
  if (total !== expected) {
    throw new Error(`Grouped rows add up to ${total} views but Vercel reports ${expected}; a bucket was truncated.`);
  }

  // The first view of each visitor-day is the landing and carries the source.
  kept.sort((a, b) => a.timestamp.localeCompare(b.timestamp) || (b.referrerHostname ? 1 : 0) - (a.referrerHostname ? 1 : 0));
  const landed = new Set<string>();
  const data = kept.flatMap((r) => {
    const at = new Date(r.timestamp).getTime() + 30 * 60_000;
    const visitorId = `vercel:${r.visitorId}:${istDate(at)}`;
    const landing = !landed.has(visitorId);
    landed.add(visitorId);
    const host = r.referrerHostname.replace(/^www\./, "");
    return Array.from({ length: r.vercel_analytics_page_view_count_count }, (_, i) => ({
      type: "PAGEVIEW",
      visitorId,
      path: r.requestPath.slice(0, 200),
      referrer: landing && i === 0 ? (!host || OWN_HOST.test(host) ? "direct" : host.slice(0, 100)) : null,
      device: r.deviceType === "desktop" ? "desktop" : "mobile",
      createdAt: new Date(at + i * 1000),
    }));
  });

  const days = new Set(data.map((d) => istDate(d.createdAt.getTime())));
  console.log(
    `Window ${since.toISOString()} → ${until.toISOString()}\n` +
    `Vercel page views: ${expected}, after excluding admin/dashboard: ${data.length}\n` +
    `Visitor-days: ${landed.size}, IST days with traffic: ${days.size}`
  );
  if (dryRun) return console.log("Dry run: nothing written.");

  const [removed, inserted] = await prisma.$transaction([
    prisma.analyticsEvent.deleteMany({
      where: { visitorId: { startsWith: "vercel:" }, createdAt: { gte: since, lt: until } },
    }),
    prisma.analyticsEvent.createMany({ data }),
  ]);
  console.log(`Replaced ${removed.count} previously imported rows with ${inserted.count}.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
