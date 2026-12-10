/**
 * The promotion page is force-dynamic; without its own skeleton the parent
 * /promotions grid skeleton would show instead, the wrong shape for one
 * business. Wrapper matches page.tsx so nothing shifts on swap.
 */
export default function PromotionLoading() {
  return (
    <div className="bg-[#FAF8F5] px-4 pt-24 pb-20 sm:px-8 sm:pt-32">
      <div className="mx-auto max-w-5xl animate-pulse">
        <div className="h-11 flex items-center">
          <div className="h-4 bg-gray-200 rounded w-28" />
        </div>

        <div className="mt-2 flex items-start gap-4">
          <div className="h-14 w-14 shrink-0 rounded-xl bg-gray-200 sm:h-16 sm:w-16" />
          <div className="min-w-0 flex-1">
            <div className="h-5 bg-gray-100 rounded-full w-24" />
            <div className="mt-2.5 h-9 sm:h-10 bg-gray-200 rounded w-3/4 max-w-md" />
            <div className="mt-3 h-5 bg-gray-100 rounded w-full max-w-lg" />
          </div>
        </div>

        <div className="mt-8 grid gap-8 lg:gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-72 rounded-2xl border border-[#EDE5D8] bg-[#F7F3EC]" />
            ))}
          </div>
          <div className="h-64 rounded-2xl border border-[#EDE5D8] bg-white" />
        </div>

        <span className="sr-only" role="status" aria-live="polite">
          Loading promotion
        </span>
      </div>
    </div>
  );
}
