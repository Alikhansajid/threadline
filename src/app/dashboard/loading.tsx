export default function DashboardLoading() {
  return (
    <div className="space-y-5 max-w-7xl mx-auto w-full animate-pulse">
      {/* Header skeleton */}
      <div>
        <div className="h-8 bg-[#E2F0CC] rounded-lg w-48 mb-2" />
        <div className="h-4 bg-[#E2F0CC] rounded w-56" />
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
        {[...Array(5)].map((_, i) => (
          <div
            key={i}
            className="bg-white rounded-2xl p-6 border border-[#D4E4C1] h-24"
          >
            <div className="h-4 bg-[#E2F0CC] rounded w-24 mb-4" />
            <div className="h-8 bg-[#E2F0CC] rounded w-16" />
          </div>
        ))}
      </div>

      {/* Chart area */}
      <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]"><div className="h-96 rounded-2xl bg-emerald-950/10"/><div className="h-96 rounded-2xl bg-white"/></div>

      {/* Table skeleton */}
      <div className="bg-white rounded-2xl p-6 border border-[#D4E4C1] space-y-4">
        <div className="h-4 bg-[#E2F0CC] rounded w-32 mb-6" />
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-12 bg-[#F8FBF4] rounded-lg" />
        ))}
      </div>
    </div>
  );
}
