/**
 * The category page queries the directory and has no loading boundary above
 * it, so a click from the "Browse by category" links would hold on the
 * previous screen. Wrapper matches page.tsx so nothing shifts on swap.
 */
export default function CategoryLoading() {
  return (
    <div className="bg-[#FAF8F5] pt-24 sm:pt-32 pb-16 sm:pb-24 px-5 sm:px-8">
      <div className="max-w-3xl mx-auto animate-pulse">
        <div className="h-3 bg-gray-200 rounded w-48 mb-3" />
        <div className="h-9 sm:h-10 bg-gray-200 rounded w-2/3 max-w-sm mb-3" />
        <div className="h-4 bg-gray-100 rounded w-full max-w-xl mb-2" />
        <div className="h-4 bg-gray-100 rounded w-1/2 max-w-xs mb-4" />
        <div className="h-4 bg-gray-200 rounded w-44 mb-8 sm:mb-10" />

        <div className="rounded-2xl border border-[#EDE5D8] bg-white divide-y divide-[#EDE5D8]">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="p-4 sm:p-5">
              <div className="h-4 bg-gray-200 rounded w-1/3 mb-2" />
              <div className="h-3.5 bg-gray-100 rounded w-1/2 mb-3" />
              <div className="h-3 bg-gray-100 rounded w-2/3" />
            </div>
          ))}
        </div>

        <span className="sr-only" role="status" aria-live="polite">
          Loading service providers
        </span>
      </div>
    </div>
  );
}
