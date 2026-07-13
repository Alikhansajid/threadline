export default function ProgressLoading() {
  return (
    <div className="space-y-6 max-w-5xl mx-auto w-full animate-pulse">
      {/* Header */}
      <div>
        <div className="h-8 bg-[#1A2340] rounded-lg w-48 mb-2" />
        <div className="h-4 bg-[#1A2340] rounded w-72" />
      </div>

      {/* Progress form skeleton */}
      <div className="bg-[#171f36] rounded-2xl p-6 border border-white/5 space-y-4">
        <div className="h-5 bg-[#1A2340] rounded w-32 mb-4" />
        <div className="h-10 bg-[#0A1739] rounded-lg" />
        <div className="h-10 bg-[#0A1739] rounded-lg" />
        <div className="h-10 bg-[#0A1739] rounded-lg" />
        <div className="h-10 bg-[#0A1739] rounded-lg w-36" />
      </div>
    </div>
  );
}
