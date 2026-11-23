import Link from "next/link";
import { Users, Repeat, Eye, BookOpen, Download } from "lucide-react";
import { formatDate } from "@/lib/utils/formatters";
import { TRAFFIC_RANGES, type TrafficRange, getTraffic } from "@/lib/analytics-data";
import TrafficChart from "./TrafficChart";

const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

function Bars({ rows }: { rows: { label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (rows.length === 0) return <p className="text-sm text-gray-400 py-6 text-center">No data yet</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-center justify-between text-sm mb-1">
            <span className="text-gray-700 truncate pr-3">{r.label}</span>
            <span className="text-gray-500 tabular-nums">{r.value}</span>
          </div>
          <div className="h-1.5 rounded-full bg-gray-100">
            <div className="h-full rounded-full bg-[#2563eb]" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function TrafficSection({ range }: { range: TrafficRange }) {
  const t = await getTraffic(range);

  const kpis = [
    { label: "Unique Visitors", value: t.visitors, sub: `${t.newVisitors} new`, icon: Users },
    { label: "Returning Visitors", value: t.returning, sub: `${pct(t.returning, t.visitors)}% of visitors`, icon: Repeat },
    { label: "Page Views", value: t.pageViews, sub: t.visitors ? `${(t.pageViews / t.visitors).toFixed(1)} per visitor` : "-", icon: Eye },
    { label: "Newspaper Reads", value: t.reads, sub: "editions opened", icon: BookOpen },
    { label: "Downloads", value: t.downloads, sub: "newspaper PDFs", icon: Download },
  ];

  const totalDeviceVisitors = t.devices.reduce((a, d) => a + d.visitors, 0);

  return (
    <section className="mb-8 sm:mb-10">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <h2 className="text-base sm:text-lg font-semibold text-gray-900">Website traffic</h2>
        <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
          {TRAFFIC_RANGES.map((r) => (
            <Link
              key={r}
              href={`/admin/analytics?range=${r}`}
              scroll={false}
              className={`px-3 sm:px-4 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                range === r ? "bg-white shadow-sm text-gray-900" : "text-gray-500 hover:text-gray-700"
              }`}
            >
              {r === "all" ? "All time" : `${r} days`}
            </Link>
          ))}
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 mb-6">
        {kpis.map(({ label, value, sub, icon: Icon }) => (
          <div key={label} className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">{label}</p>
              <Icon className="h-4 w-4 text-gray-300" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-gray-900">{value}</p>
            <p className="text-xs text-gray-400 mt-1">{sub}</p>
          </div>
        ))}
      </div>

      {/* Daily visitors / views */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6 mb-6">
        <h3 className="text-sm font-semibold text-gray-900 mb-4">Visitors per day</h3>
        <TrafficChart data={t.daily} />
      </div>

      <div className="grid lg:grid-cols-3 gap-4 sm:gap-6 mb-6">
        {/* Top pages */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 overflow-hidden">
          <h3 className="text-sm font-semibold text-gray-900 px-4 sm:px-6 pt-4 sm:pt-5 pb-3">Top Pages</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-y border-gray-100">
                <tr>
                  <th className="text-left px-4 sm:px-6 py-2.5 font-medium text-gray-600">Page</th>
                  <th className="text-left px-4 py-2.5 font-medium text-gray-600">Views</th>
                  <th className="text-left px-4 py-2.5 font-medium text-gray-600">Visitors</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {t.topPages.map((p) => (
                  <tr key={p.path} className="hover:bg-gray-50">
                    <td className="px-4 sm:px-6 py-3 max-w-[280px]">
                      <Link href={p.path} target="_blank" className="font-medium text-gray-900 hover:underline line-clamp-1">
                        {p.path}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-gray-700">{p.views}</td>
                    <td className="px-4 py-3 text-gray-700">{p.visitors}</td>
                  </tr>
                ))}
                {t.topPages.length === 0 && (
                  <tr><td colSpan={3} className="px-6 py-10 text-center text-gray-400">No data yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Sources + devices */}
        <div className="space-y-4 sm:space-y-6">
          <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Where visitors come from</h3>
            <Bars rows={t.sources.map((s) => ({ label: s.label, value: s.visits }))} />
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Devices</h3>
            <Bars
              rows={t.devices
                .sort((a, b) => b.visitors - a.visitors)
                .map((d) => ({
                  label: `${d.device === "mobile" ? "Mobile" : "Desktop"} · ${pct(d.visitors, totalDeviceVisitors)}%`,
                  value: d.visitors,
                }))}
            />
          </div>
        </div>
      </div>

      {/* Newspaper editions */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <h3 className="text-sm font-semibold text-gray-900 px-4 sm:px-6 pt-4 sm:pt-5 pb-3">Newspaper Editions</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-y border-gray-100">
              <tr>
                <th className="text-left px-4 sm:px-6 py-2.5 font-medium text-gray-600">Edition</th>
                <th className="text-left px-4 py-2.5 font-medium text-gray-600">Reads</th>
                <th className="text-left px-4 py-2.5 font-medium text-gray-600">Downloads</th>
                <th className="text-left px-4 py-2.5 font-medium text-gray-600 hidden sm:table-cell">Unique Readers</th>
                <th className="text-left px-4 py-2.5 font-medium text-gray-600 hidden lg:table-cell">Dated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {t.editions.map((e) => (
                <tr key={e.id} className="hover:bg-gray-50">
                  <td className="px-4 sm:px-6 py-3 max-w-[240px]">
                    <Link href={`/newspaper/${e.id}`} target="_blank" className="font-medium text-gray-900 hover:underline line-clamp-1">
                      {e.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-gray-700">{e.reads}</td>
                  <td className="px-4 py-3 text-gray-700">{e.downloads}</td>
                  <td className="px-4 py-3 text-gray-700 hidden sm:table-cell">{e.readers}</td>
                  <td className="px-4 py-3 text-gray-400 hidden lg:table-cell whitespace-nowrap">{formatDate(e.date)}</td>
                </tr>
              ))}
              {t.editions.length === 0 && (
                <tr><td colSpan={5} className="px-6 py-10 text-center text-gray-400">No data yet</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
