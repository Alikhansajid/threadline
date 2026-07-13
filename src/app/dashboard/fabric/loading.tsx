export default function FabricLoading() {
  return (
    <div className="space-y-6 max-w-5xl mx-auto w-full animate-pulse">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="h-8 bg-[#1A2340] rounded-lg w-48 mb-2" />
          <div className="h-4 bg-[#1A2340] rounded w-64" />
        </div>
        <div className="h-10 bg-[#1A2340] rounded-lg w-36" />
      </div>

      {/* Inventory table skeleton */}
      <div className="bg-[#171f36] rounded-2xl p-6 border border-white/5 space-y-4">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-14 bg-[#0A1739] rounded-lg" />
        ))}
      </div>
    </div>
  );
}
