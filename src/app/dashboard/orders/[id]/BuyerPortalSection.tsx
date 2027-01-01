"use client";

import { confirmAction } from "@/lib/confirm-action";
import { useState, useTransition } from "react";
import { inviteBuyerToOrder, revokeBuyerAccess } from "@/app/actions/buyer";
import { toast } from "react-hot-toast";
import { UserPlus, Mail, Trash2, AlertCircle, CheckCircle2, Loader2, X, Users } from "lucide-react";
import { useRouter } from "next/navigation";

interface AccessItem {
  id: string;
  buyerUserId: string;
  email: string;
  companyName: string;
  firstName: string;
  lastName: string;
  phone?: string;
  location?: string;
  grantedAt: string;
  status: "Active" | "Pending";
}

interface PendingItem {
  id: string;
  email: string;
  createdAt: string;
  expiresAt: string;
  status: "Pending";
}

export function BuyerPortalSection({
  orderId,
  buyerData,
}: {
  orderId: string;
  buyerData: {
    activeAccesses: AccessItem[];
    pendingInvites: PendingItem[];
  };
}) {
  const router = useRouter();
  const [showModal, setShowModal] = useState(false);
  const [email, setEmail] = useState("");
  const [buyerName, setBuyerName] = useState("");
  const [isPending, startTransition] = useTransition();
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setMessage(null);

    startTransition(async () => {
      const res = await inviteBuyerToOrder({
        orderId,
        email: email.trim(),
        buyerName: buyerName.trim() || undefined,
      });

      if (res?.error) {
        setMessage({ type: "error", text: res.error });
      } else {
        if (res?.alreadyRegistered) {
          setMessage({
            type: "success",
            text: `Access granted! ${email} can now see this order in their portal.`,
          });
        } else {
          setMessage({
            type: "success",
            text: `Invitation sent to ${email}. They will get access once they create an account.`,
          });
        }
        setEmail("");
        setBuyerName("");
        router.refresh();
        setTimeout(() => {
          setShowModal(false);
          setMessage(null);
        }, 2000);
      }
    });
  };

  const handleRevoke = async (buyerUserId: string) => {
    if (!await confirmAction("Are you sure you want to revoke access for this buyer?", "Revoke access", true)) return;

    setRevokingId(buyerUserId);
    const res = await revokeBuyerAccess(orderId, buyerUserId);
    setRevokingId(null);

    if (res?.error) {
      toast.error(res.error);
    } else {
      router.refresh();
    }
  };

  const totalAccess = buyerData.activeAccesses.length + buyerData.pendingInvites.length;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
      {/* Section Header */}
      <div className="p-6 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 text-lg">Buyer Access</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Share live production tracking for this order directly with your buyer account.
            </p>
          </div>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white font-bold hover:bg-emerald-700 transition-colors rounded-xl shadow-sm cursor-pointer"
        >
          <UserPlus className="h-4 w-4" />
          Share With Buyer
        </button>
      </div>

      {/* Content Body */}
      <div className="p-6">
        {totalAccess === 0 ? (
          <div className="py-8 flex flex-col items-center justify-center text-center">
            <div className="h-12 w-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
              <Mail className="h-6 w-6" />
            </div>
            <p className="font-semibold text-slate-900">No buyers connected yet</p>
            <p className="text-xs text-slate-500 max-w-sm mt-1">
              Invite your buyer by email. Once accepted, they can view live progress for this order in their portal.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[600px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-xs font-semibold">
                <tr>
                  <th className="px-4 py-3">Buyer Email</th>
                  <th className="px-4 py-3">Company / Name</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Granted Date</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {/* Active Access Grants */}
                {buyerData.activeAccesses.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/50">
                    <td className="px-4 py-3 font-medium text-slate-900">{item.email}</td>
                    <td className="px-4 py-3 text-slate-700">
                      <div className="font-semibold text-slate-900">{item.companyName}</div>
                      <div className="text-xs text-slate-500">
                        {[
                          `${item.firstName} ${item.lastName}`.trim(),
                          item.location,
                          item.phone,
                        ]
                          .filter(Boolean)
                          .join(" • ")}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {new Date(item.grantedAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleRevoke(item.buyerUserId)}
                        disabled={revokingId === item.buyerUserId}
                        className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                        title="Revoke Access"
                      >
                        {revokingId === item.buyerUserId ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    </td>
                  </tr>
                ))}

                {/* Pending Invites */}
                {buyerData.pendingInvites.map((item) => (
                  <tr key={item.id} className="bg-amber-50/20 hover:bg-amber-50/40">
                    <td className="px-4 py-3 font-medium text-slate-700">{item.email}</td>
                    <td className="px-4 py-3 text-slate-400 italic">Awaiting Registration</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                        Pending
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">
                      {new Date(item.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-slate-400">—</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Share Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
            <div className="p-6 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-slate-900 text-lg">Share Order With Buyer</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleInvite} className="p-6 space-y-4">
              {message && (
                <div
                  className={`p-3 rounded-xl border text-sm font-medium flex items-center gap-2 ${
                    message.type === "error"
                      ? "bg-red-50 border-red-200 text-red-600"
                      : "bg-emerald-50 border-emerald-200 text-emerald-600"
                  }`}
                >
                  {message.type === "error" ? (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  )}
                  {message.text}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Buyer Email *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="buyer@ecostitch.com"
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm shadow-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Buyer Name / Contact (optional)
                </label>
                <input
                  type="text"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="John Smith"
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm shadow-sm"
                />
              </div>

              <div className="pt-3 flex justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold text-sm transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-2 px-5 py-2 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition-colors disabled:opacity-50 text-sm shadow-sm cursor-pointer"
                >
                  {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isPending ? "Sharing..." : "Share Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
