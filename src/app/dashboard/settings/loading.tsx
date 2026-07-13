export default function SettingsLoading() {
  return (
    <div className="max-w-4xl mx-auto w-full space-y-8 animate-pulse">
      {/* Header */}
      <div>
        <div className="h-8 bg-[#1A2340] rounded-lg w-32 mb-2" />
        <div className="h-4 bg-[#1A2340] rounded w-72" />
      </div>

      {/* Org card */}
      <div className="bg-[#171f36] rounded-2xl p-6 border border-white/5 space-y-4">
        <div className="h-5 bg-[#1A2340] rounded w-40 mb-4" />
        <div className="h-10 bg-[#0A1739] rounded-lg" />
        <div className="h-10 bg-[#0A1739] rounded-lg" />
      </div>

      {/* Team card */}
      <div className="bg-[#171f36] rounded-2xl p-6 border border-white/5 space-y-4">
        <div className="h-5 bg-[#1A2340] rounded w-32 mb-4" />
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-14 bg-[#0A1739] rounded-lg" />
        ))}
      </div>
    </div>
  );
}
