export default function DashboardLoading() {
  return (
    <div className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6" aria-busy="true" aria-label="Loading page">
      <div className="mb-6 h-10 w-64 animate-pulse rounded-lg bg-surface-2" />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl bg-surface-2" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="h-72 animate-pulse rounded-xl bg-surface-2 lg:col-span-2" />
        <div className="h-72 animate-pulse rounded-xl bg-surface-2" />
      </div>
    </div>
  );
}
