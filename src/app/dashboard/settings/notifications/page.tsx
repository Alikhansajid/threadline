import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { CheckCircle2, XCircle, Bell } from "lucide-react";

const EVENT_LABELS: Record<string, string> = {
  INVITE_SENT: "Buyer Invite Sent",
  INVITE_RESENT: "Invite Resent",
  PROGRESS_UPDATE: "Progress Update",
  ORDER_UPDATED: "Order Update",
};

const EVENT_COLORS: Record<string, string> = {
  INVITE_SENT: "text-[#CC3CFE] bg-[#CC3CFE]/10 border-[#CC3CFE]/20",
  INVITE_RESENT: "text-[#d5c0d6] bg-white/5 border-white/10",
  PROGRESS_UPDATE: "text-[#20C3FC] bg-[#20C3FC]/10 border-[#20C3FC]/20",
  ORDER_UPDATED: "text-[#FDB62A] bg-[#FDB62A]/10 border-[#FDB62A]/20",
};

export default async function NotificationsPage() {
  const { organization, role } = await getOrgContextWithRole();

  if (role !== "OWNER") {
    redirect("/dashboard/settings");
  }

  const logs = await prisma.notificationLog.findMany({
    where: { organizationId: organization.id },
    orderBy: { sentAt: "desc" },
    take: 100,
    // Join order PO number
    include: { organization: false } as any,
  });

  // Fetch order PO numbers for display
  const orderIds = [...new Set(logs.map((l) => l.orderId).filter(Boolean))] as string[];
  const orders = await prisma.order.findMany({
    where: { id: { in: orderIds } },
    select: { id: true, poNumber: true, buyerName: true },
  });
  const orderMap = Object.fromEntries(orders.map((o) => [o.id, o]));

  return (
    <div className="max-w-6xl mx-auto w-full space-y-8">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 rounded-xl bg-[#CC3CFE]/10">
            <Bell className="h-6 w-6 text-[#CC3CFE]" />
          </div>
          <div>
            <h2 className="text-3xl font-bold text-[#dbe1ff] tracking-tight">Notification Log</h2>
            <p className="text-[#d5c0d6] text-sm mt-0.5">
              All buyer emails sent from this organization — last 100 entries.
            </p>
          </div>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {(["INVITE_SENT", "INVITE_RESENT", "PROGRESS_UPDATE", "ORDER_UPDATED"] as const).map((type) => {
          const count = logs.filter((l) => l.eventType === type).length;
          const successCount = logs.filter((l) => l.eventType === type && l.success).length;
          return (
            <div key={type} className="bg-[#171f36] rounded-2xl p-5 border border-white/5">
              <p className="text-xs text-[#7F89AC] font-semibold uppercase tracking-wider mb-1">{EVENT_LABELS[type]}</p>
              <p className="text-2xl font-bold text-[#dbe1ff]">{count}</p>
              <p className="text-[10px] text-[#7F89AC] mt-1">{successCount} delivered</p>
            </div>
          );
        })}
      </div>

      {/* Table */}
      <div className="bg-[#171f36] rounded-2xl border border-white/5 overflow-hidden shadow-lg">
        <div className="p-5 border-b border-white/5 bg-[#222941]/50">
          <h3 className="font-bold text-[#dbe1ff]">Email History</h3>
        </div>

        {logs.length === 0 ? (
          <div className="p-12 text-center">
            <Bell className="h-10 w-10 text-[#3d4869] mx-auto mb-3" />
            <p className="text-[#7F89AC]">No notifications sent yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[10px] uppercase tracking-widest text-[#7F89AC] font-semibold border-b border-white/5">
                  <th className="text-left p-4">Date &amp; Time</th>
                  <th className="text-left p-4">Event</th>
                  <th className="text-left p-4">Recipient</th>
                  <th className="text-left p-4">Order</th>
                  <th className="text-left p-4">Status</th>
                  <th className="text-left p-4">Subject</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {logs.map((log) => {
                  const order = log.orderId ? orderMap[log.orderId] : null;
                  const eventColor = EVENT_COLORS[log.eventType] ?? "text-[#7F89AC] bg-white/5 border-white/10";
                  return (
                    <tr key={log.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="p-4 text-[#7F89AC] text-xs whitespace-nowrap">
                        {new Date(log.sentAt).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="p-4">
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${eventColor}`}>
                          {EVENT_LABELS[log.eventType] ?? log.eventType}
                        </span>
                      </td>
                      <td className="p-4 text-[#dbe1ff] font-medium max-w-[180px] truncate">
                        {log.recipient}
                      </td>
                      <td className="p-4 text-[#7F89AC] text-xs">
                        {order ? (
                          <span className="text-[#20C3FC] font-semibold">{order.poNumber ?? order.buyerName}</span>
                        ) : (
                          <span className="text-[#3d4869]">—</span>
                        )}
                      </td>
                      <td className="p-4">
                        {log.success ? (
                          <div className="flex items-center gap-1.5 text-green-400">
                            <CheckCircle2 className="h-4 w-4" />
                            <span className="text-xs font-semibold">Sent</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-rose-400 group relative cursor-default">
                            <XCircle className="h-4 w-4" />
                            <span className="text-xs font-semibold">Failed</span>
                            {log.errorMessage && (
                              <div className="absolute left-0 top-full mt-1 z-10 hidden group-hover:block bg-[#0d1635] border border-white/10 rounded-lg p-3 text-xs text-[#d5c0d6] max-w-xs shadow-xl whitespace-normal">
                                {log.errorMessage}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="p-4 text-[#7F89AC] text-xs max-w-[220px] truncate" title={log.subject ?? undefined}>
                        {log.subject ?? <span className="text-[#3d4869]">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
