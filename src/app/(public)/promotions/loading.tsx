/**
 * Promotions is force-dynamic (what is live depends on today's date in IST);
 * this keeps the nav click responsive. Wrapper matches page.tsx so nothing
 * shifts on swap.
 */
export default function PromotionsLoading() {
  return (
    <div className="bg-[#FAF8F5] px-4 pt-24 pb-12 sm:px-8 sm:pt-32 sm:pb-16">
      <div className="mx-auto max-w-5xl animate-pulse">
        <div className="flex items-center gap-3">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#C8541A]/40" />
          <div className="h-8 sm:h-9 bg-gray-200 rounded w-44" />
        </div>
        <div className="ml-[22px] mt-2 h-4 bg-gray-100 rounded w-full max-w-md" />

        {/* Spotlight */}
        <div className="mt-6 sm:mt-8 h-56 sm:h-64 rounded-2xl border border-[#EDE5D8] bg-[#F0E9DF]" />

        {/* Category pills + cards */}
        <div className="mt-8 sm:mt-10 flex gap-2 mb-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-8 bg-gray-100 rounded-full w-24" />
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="border border-[#EDE5D8] rounded-2xl overflow-hidden bg-white">
              <div className="h-40 bg-gray-200" />
              <div className="p-4">
                <div className="h-4 bg-gray-200 rounded w-3/4 mb-2" />
                <div className="h-3.5 bg-gray-100 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>

        <span className="sr-only" role="status" aria-live="polite">
          Loading promotions
        </span>
      </div>
    </div>
  );
}
