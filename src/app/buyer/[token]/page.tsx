import { verifyBuyerToken } from "@/app/actions/buyer";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import {
  Calendar,
  Building2,
  ShieldAlert,
  Clock,
  Lock,
} from "lucide-react";
import { OrderLineItemCard } from "@/components/OrderLineItemCard";

export default async function BuyerPortalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const result = await verifyBuyerToken(token);

  if ("error" in result) {
    return (
      <div className="min-h-screen bg-[#081027] flex items-center justify-center px-4">
        <div className="bg-[#0A1739] border border-[#0A1330] rounded-2xl p-10 shadow-2xl max-w-md w-full text-center">
          <div className="h-16 w-16 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-400 mx-auto mb-6">
            <ShieldAlert className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">Link Invalid</h1>
          <p className="text-[#d5c0d6] text-sm">{result.error}</p>
        </div>
      </div>
    );
  }

  const { order, organization } = result;

  // Realtime subscription check
  const subAccess = await getSubscriptionAccess(organization.id);

  if (!subAccess.canAccess) {
    return (
      <div className="min-h-screen bg-[#081027] flex items-center justify-center px-4">
        <div className="bg-[#0A1739] border border-[#0A1330] rounded-2xl p-10 shadow-2xl max-w-md w-full text-center">
          <div className="h-16 w-16 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-400 mx-auto mb-6">
            <Lock className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">Access Locked</h1>
          <p className="text-[#d5c0d6] text-sm">
            This portal is temporarily unavailable. Please contact the supplier ({organization.name}) to resolve this issue.
          </p>
        </div>
      </div>
    );
  }

  // Calculate metrics
  let totalOrderQty = 0;
  let totalShippedQty = 0;
  const allLogs: any[] = [];

  for (const item of order.lineItems) {
    totalOrderQty += item.totalQty;
    let itemShipped = 0;
    for (const log of item.stageProgress) {
      if (log.stage === "SHIPPED") itemShipped += log.quantity;
      allLogs.push({ ...log, itemCode: item.itemCode, styleName: item.styleName });
    }
    totalShippedQty += itemShipped;
  }

  allLogs.sort((a, b) => new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime());

  return (
    <div className="min-h-screen bg-[#081027] text-[#dbe1ff] flex items-center justify-center p-6 md:p-12">
      <main className="w-full max-w-4xl flex flex-col gap-8">
        {/* Header Branding (Read-Only) */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 px-4">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-bold text-[#CC3CFE] tracking-widest">BUYER PORTAL</span>
            <h1 className="text-3xl font-extrabold tracking-tight text-white">Threadline</h1>
          </div>
          <div className="flex items-center gap-3 bg-[#171f36]/50 p-2 rounded-full border border-white/5 pr-4">
            <div className="w-10 h-10 rounded-full overflow-hidden bg-[#CC3CFE]/20 flex items-center justify-center text-[#CC3CFE]">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="flex flex-col">
              <p className="text-[10px] text-[#d5c0d6] uppercase tracking-tighter">Authorized Partner</p>
              <p className="text-sm font-bold text-white">{organization.name}</p>
            </div>
          </div>
        </header>

        {/* Main Tracking Card */}
        <div className="glass-panel rounded-2xl p-6 md:p-8 flex flex-col gap-8">
          {/* Order Context Row */}
          <div className="flex flex-col md:flex-row justify-between gap-6 border-b border-white/5 pb-6">
            <div className="space-y-1">
              <label className="text-xs text-[#d5c0d6]">PO Number</label>
              <p className="text-xl font-bold text-white">{order.poNumber || "N/A"}</p>
              <p className="text-xs text-[#d5c0d6]">
                Buyer: <span className="text-white font-semibold">{order.buyerName}</span> &middot; Total Units: {totalOrderQty.toLocaleString()}
              </p>
            </div>
            <div className="space-y-1 md:text-right">
              <label className="text-xs text-[#d5c0d6]">Estimated Delivery</label>
              <div className="flex items-center md:justify-end gap-2 text-[#20C3FC] font-bold">
                <Calendar className="h-4 w-4" />
                <p className="text-lg">
                  {new Date(order.deadline).toLocaleDateString("en-US", {
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              </div>
            </div>
          </div>

          {/* Style Line Items */}
          <div>
            <h3 className="text-xs font-semibold text-[#d5c0d6] uppercase tracking-widest mb-4">Style Line Items</h3>
            <div className="space-y-4">
              {order.lineItems.map((item) => (
                <OrderLineItemCard key={item.id} orderId={order.id} lineItem={item} readOnly={true} />
              ))}
            </div>
          </div>

          {/* Stage History */}
          <section className="flex flex-col gap-4 pt-6 border-t border-white/5">
            <h3 className="text-xs font-semibold text-[#d5c0d6] uppercase tracking-widest">
              Production Stage History
            </h3>
            {allLogs.length === 0 ? (
              <p className="text-[#d5c0d6] text-xs">No stage changes recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {allLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center gap-3 p-3 bg-[#131b32] rounded-xl border border-white/5 text-xs text-[#dbe1ff]"
                  >
                    <Clock className="h-4 w-4 text-[#CC3CFE] shrink-0" />
                    <span className="font-semibold text-white">
                      {entry.quantity} units at {entry.stage.replace("_", " ")}
                    </span>
                    <span className="text-[#d5c0d6]">
                      ({entry.itemCode} - {entry.styleName}) on {new Date(entry.loggedAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Support Footer */}
        <footer className="flex flex-col md:flex-row items-center justify-between px-4 text-center md:text-left gap-4 text-xs text-[#d5c0d6]">
          <div className="flex flex-col">
            <p className="opacity-60">Need assistance with this order?</p>
            <p className="text-[#dbe1ff]">Contact: support@threadline.com</p>
          </div>
          <div>
            <span className="font-semibold tracking-widest uppercase text-[#CC3CFE]">
              Powered by Threadline Textile OS
            </span>
          </div>
        </footer>
      </main>
    </div>
  );
}
