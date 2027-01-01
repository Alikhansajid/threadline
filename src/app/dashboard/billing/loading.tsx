export default function BillingLoading() {
  return (
    <div className="mx-auto w-full max-w-3xl animate-pulse space-y-6 px-4" aria-label="Loading billing">
      <div className="h-8 w-56 rounded bg-slate-200" />
      <div className="h-96 rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}
