export default function Loading() {
  return (
    <div className="space-y-6 pb-10 pt-2" aria-busy="true" aria-label="Loading workspace">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="skeleton-shimmer h-56 rounded-2xl bg-white ring-1 ring-slate-200 lg:col-span-8" />
        <div className="skeleton-shimmer h-56 rounded-2xl bg-white ring-1 ring-slate-200 lg:col-span-4" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="skeleton-shimmer h-32 rounded-2xl bg-white ring-1 ring-slate-200"
          />
        ))}
      </div>

      <div className="skeleton-shimmer h-72 rounded-2xl bg-white ring-1 ring-slate-200" />
    </div>
  );
}
