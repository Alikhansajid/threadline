export default function BillingLoading() {
  return (
    <div className="space-y-6 max-w-4xl mx-auto w-full animate-pulse">
      {/* Header */}
      <div>
        <div className="h-8 bg-[#1A2340] rounded-lg w-32 mb-2" />
        <div className="h-4 bg-[#1A2340] rounded w-56" />
      </div>

      {/* Current plan */}
      <div className="bg-[#171f36] rounded-2xl p-6 border border-white/5 h-40" />

      {/* Plan cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[...Array(3)].map((_, i) => (
          <div
            key={i}
            className="bg-[#171f36] rounded-2xl p-6 border border-white/5 h-72"
          />
        ))}
      </div>
    </div>
  );
}
