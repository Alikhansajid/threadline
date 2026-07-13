export default function OrdersLoading() {
  return (
    <div className="space-y-6 max-w-7xl mx-auto w-full animate-pulse">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="h-8 bg-[#1A2340] rounded-lg w-40 mb-2" />
          <div className="h-4 bg-[#1A2340] rounded w-64" />
        </div>
        <div className="h-10 bg-[#1A2340] rounded-lg w-36" />
      </div>

      {/* Order cards */}
      <div className="space-y-4">
        {[...Array(5)].map((_, i) => (
          <div
            key={i}
            className="bg-[#171f36] rounded-2xl p-6 border border-white/5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="h-5 bg-[#1A2340] rounded w-48" />
              <div className="h-5 bg-[#1A2340] rounded w-20" />
            </div>
            <div className="h-4 bg-[#0A1739] rounded w-64" />
            <div className="h-1.5 bg-[#2c344c] rounded-full w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
