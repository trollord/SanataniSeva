/**
 * Home is force-dynamic and queries the directory on every visit; this keeps
 * the nav click responsive. In its own route group so the skeleton is only
 * ever shown for /, never for the other pages under (public). Wrapper matches
 * NewsBannerStrip + HomeMasthead so nothing shifts on swap.
 */
export default function HomeLoading() {
  return (
    <div className="bg-[#FAF8F5] animate-pulse">
      {/* News banner */}
      <div className="mt-[60px] w-full px-5 pt-5 sm:px-8 sm:pt-8 lg:px-12">
        <div className="mx-auto h-[184px] max-w-[1200px] rounded-2xl border border-[#EDE5D8] bg-[#F0E9DF] sm:h-[280px]" />
      </div>

      {/* Masthead */}
      <div
        className="w-full px-5 sm:px-8 lg:px-12"
        style={{ paddingTop: "clamp(56px,7vw,88px)", paddingBottom: "clamp(56px,7vw,88px)" }}
      >
        <div className="mx-auto max-w-[1200px]">
          <div className="h-3 bg-gray-200 rounded w-72 max-w-full" />
          <div className="mt-4 h-px bg-[#E5D9C8]" />

          <div className="mt-10 grid grid-cols-12 gap-x-6 gap-y-12 lg:mt-14 lg:gap-x-10">
            <div className="col-span-12 lg:col-span-7">
              <div className="h-3 bg-gray-200 rounded w-40 mb-6" />
              <div className="h-12 sm:h-16 bg-gray-200 rounded w-full max-w-lg mb-3" />
              <div className="h-12 sm:h-16 bg-gray-200 rounded w-4/5 max-w-md mb-8" />
              <div className="h-4 bg-gray-100 rounded w-full max-w-xl mb-2" />
              <div className="h-4 bg-gray-100 rounded w-2/3 max-w-md" />
            </div>
            <div className="hidden lg:block lg:col-span-5 h-80 bg-gray-200 rounded-2xl" />
          </div>
        </div>
      </div>

      <span className="sr-only" role="status" aria-live="polite">
        Loading home
      </span>
    </div>
  );
}
