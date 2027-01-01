import { ServerPager } from "@/components/ServerPager";
import { pageNumber, windowFor, type ListParams } from "@/lib/paging";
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
  INVITE_SENT: "text-blue-600 bg-blue-50 border-blue-200",
  INVITE_RESENT: "text-slate-600 bg-slate-50 border-slate-200",
  PROGRESS_UPDATE: "text-emerald-600 bg-emerald-50 border-emerald-200",
  ORDER_UPDATED: "text-amber-600 bg-amber-50 border-amber-200",
};

export default async function NotificationsPage({searchParams}:{searchParams:Promise<ListParams>}) {
  const page=pageNumber((await searchParams).page);
  const { organization, role } = await getOrgContextWithRole();

  if (role !== "OWNER") {
    redirect("/dashboard/settings");
  }

  const where={organizationId:organization.id};
  const [logs,groups]=await Promise.all([
    prisma.notificationLog.findMany({where,...windowFor(page),orderBy:[{sentAt:"desc"},{id:"desc"}]}),
    prisma.notificationLog.groupBy({by:["eventType","success"],where,_count:true}),
  ]);
  const total=groups.reduce((sum,row)=>sum+row._count,0);

  // Fetch order PO numbers for display
  const orderIds = [...new Set(logs.map((l) => l.orderId).filter(Boolean))] as string[];
  const orders = await prisma.order.findMany({
    where: { organizationId: organization.id, id: { in: orderIds } },
    select: { id: true, poNumber: true, buyerName: true },
  });
  const orderMap = Object.fromEntries(orders.map((o) => [o.id, o]));

  return (
    <div className="max-w-6xl mx-auto w-full space-y-8">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 rounded-xl bg-blue-50">
            <Bell className="h-6 w-6 text-blue-600" />
          </div>
          <div>
            <h2 className="text-3xl font-bold text-slate-900 tracking-tight">Notification Log</h2>
            <p className="text-slate-500 text-sm mt-0.5">
              Delivery history for this office.
            </p>
          </div>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {(["INVITE_SENT", "INVITE_RESENT", "PROGRESS_UPDATE", "ORDER_UPDATED"] as const).map((type) => {
          const count = groups.filter(l=>l.eventType===type).reduce((sum,row)=>sum+row._count,0);
          const successCount = groups.find(l=>l.eventType===type && l.success)?._count ?? 0;
          return (
            <div key={type} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
              <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider mb-1">{EVENT_LABELS[type]}</p>
              <p className="text-2xl font-bold text-slate-900">{count}</p>
              <p className="text-[10px] text-slate-400 mt-1">{successCount} delivered</p>
            </div>
          );
        })}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-5 border-b border-slate-200 bg-slate-50">
          <h3 className="font-bold text-slate-900">Email History</h3>
        </div>

        {logs.length === 0 ? (
          <div className="p-12 text-center">
            <Bell className="h-10 w-10 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">No notifications sent yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[10px] uppercase tracking-widest text-slate-500 font-semibold border-b border-slate-200 bg-slate-50">
                  <th className="text-left p-4">Date &amp; Time</th>
                  <th className="text-left p-4">Event</th>
                  <th className="text-left p-4">Recipient</th>
                  <th className="text-left p-4">Order</th>
                  <th className="text-left p-4">Status</th>
                  <th className="text-left p-4">Subject</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => {
                  const order = log.orderId ? orderMap[log.orderId] : null;
                  const eventColor = EVENT_COLORS[log.eventType] ?? "text-slate-500 bg-slate-50 border-slate-200";
                  return (
                    <tr key={log.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="p-4 text-slate-500 text-xs whitespace-nowrap">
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
                      <td className="p-4 text-slate-900 font-medium max-w-[180px] truncate">
                        {log.recipient}
                      </td>
                      <td className="p-4 text-slate-500 text-xs">
                        {order ? (
                          <span className="text-blue-600 font-semibold">{order.poNumber ?? order.buyerName}</span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="p-4">
                        {log.success ? (
                          <div className="flex items-center gap-1.5 text-emerald-600">
                            <CheckCircle2 className="h-4 w-4" />
                            <span className="text-xs font-semibold">Sent</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-red-500 group relative cursor-default">
                            <XCircle className="h-4 w-4" />
                            <span className="text-xs font-semibold">Failed</span>
                            {log.errorMessage && (
                              <div className="absolute left-0 top-full mt-1 z-10 hidden group-hover:block bg-white border border-slate-200 rounded-lg p-3 text-xs text-slate-600 max-w-xs shadow-xl whitespace-normal">
                                {log.errorMessage}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="p-4 text-slate-500 text-xs max-w-[220px] truncate" title={log.subject ?? undefined}>
                        {log.subject ?? <span className="text-slate-300">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <ServerPager total={total} label="notifications"/>
    </div>
  );
}
