export default function DashboardLoading() {
  return (
    <div className="space-y-8 max-w-7xl mx-auto w-full animate-pulse">
      {/* Header skeleton */}
      <div>
        <div className="h-8 bg-[#1A2340] rounded-lg w-48 mb-2" />
        <div className="h-4 bg-[#1A2340] rounded w-80" />
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="bg-[#171f36] rounded-2xl p-6 border border-white/5 h-32"
          >
            <div className="h-4 bg-[#1A2340] rounded w-24 mb-4" />
            <div className="h-8 bg-[#1A2340] rounded w-16" />
          </div>
        ))}
      </div>

      {/* Chart area */}
      <div className="bg-[#171f36] rounded-2xl p-6 border border-white/5 h-64" />

      {/* Table skeleton */}
      <div className="bg-[#171f36] rounded-2xl p-6 border border-white/5 space-y-4">
        <div className="h-4 bg-[#1A2340] rounded w-32 mb-6" />
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-12 bg-[#0A1739] rounded-lg" />
        ))}
      </div>
    </div>
  );
}
