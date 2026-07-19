// import { verifyBuyerToken } from "@/app/actions/buyer";
// import { STAGE_ORDER } from "@/lib/stage-order";
// import { Lock, Calendar, Package, Building2, ExternalLink, Clock, CheckCircle2, PlayCircle, Circle } from "lucide-react";
// import type { Metadata } from "next";

// export const metadata: Metadata = {
//   title: "Order Tracking — Threadline",
//   description: "Live production progress for your order.",
// };

// // ─── Expired / Invalid Page ───────────────────────────────────────────────────

// function ExpiredPage({ message, factoryName }: { message: string; factoryName?: string }) {
//   return (
//     <div style={{ minHeight: "100vh", background: "#060e22", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}>
//       <div style={{ background: "#0d1635", border: "1px solid rgba(255,255,255,0.06)", borderRadius: "20px", padding: "48px 36px", maxWidth: "440px", width: "100%", textAlign: "center" }}>
//         <div style={{ width: "72px", height: "72px", borderRadius: "50%", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 24px" }}>
//           <Lock style={{ width: "32px", height: "32px", color: "#f87171" }} />
//         </div>
//         <h1 style={{ margin: "0 0 12px", fontSize: "24px", fontWeight: 800, color: "#ffffff", fontFamily: "system-ui,sans-serif" }}>
//           Link Invalid or Expired
//         </h1>
//         <p style={{ margin: "0 0 24px", fontSize: "15px", color: "#d5c0d6", lineHeight: 1.6, fontFamily: "system-ui,sans-serif" }}>
//           {message}
//         </p>
//         {factoryName && (
//           <p style={{ margin: 0, fontSize: "13px", color: "#7F89AC", fontFamily: "system-ui,sans-serif" }}>
//             Please contact <strong style={{ color: "#dbe1ff" }}>{factoryName}</strong> for a new tracking link.
//           </p>
//         )}
//         <p style={{ marginTop: "32px", fontSize: "11px", color: "#3d4869", textTransform: "uppercase", letterSpacing: "2px", fontFamily: "system-ui,sans-serif" }}>
//           Powered by Threadline
//         </p>
//       </div>
//     </div>
//   );
// }

// // ─── Stage Stage Color Coding ─────────────────────────────────────────────────

// const STAGE_COLORS: Record<string, string> = {
//   CUTTING: "#20C3FC",
//   STITCHING: "#CC3CFE",
//   DYEING_PRINTING: "#FDB62A",
//   FINISHING: "#a78bfa",
//   QC: "#34d399",
//   PACKED: "#fb7185",
//   SHIPPED: "#4ade80",
// };

// // ─── Main Page ────────────────────────────────────────────────────────────────

// export default async function BuyerPortalPage({
//   params,
// }: {
//   params: Promise<{ token: string }>;
// }) {
//   const { token } = await params;
//   const result = await verifyBuyerToken(token);

//   if ("error" in result) {
//     return <ExpiredPage message={result.error as string} />;
//   }

//   const invite = result.invite!;
//   const order = result.order!;
//   const organization = result.organization!;

//   // ── Compute metrics ──────────────────────────────────────────────────────
//   let totalQty = 0;
//   let totalShipped = 0;
//   let mostRecentLog: Date | null = null;

//   const lineItemsData = order.lineItems.map((item) => {
//     const cumulative: Record<string, number> = {};
//     STAGE_ORDER.forEach((s) => (cumulative[s] = 0));

//     for (const log of item.stageProgress) {
//       cumulative[log.stage] = (cumulative[log.stage] ?? 0) + log.quantity;
//       const logDate = new Date(log.loggedAt);
//       if (!mostRecentLog || logDate > mostRecentLog) mostRecentLog = logDate;
//     }

//     const getUnitsAtStage = (stage: string, i: number): number => {
//       const next = STAGE_ORDER[i + 1];
//       return Math.max(0, cumulative[stage] - (next ? cumulative[next] : 0));
//     };

//     const shipped = cumulative["SHIPPED"] ?? 0;
//     totalQty += item.totalQty;
//     totalShipped += shipped;

//     const stages = STAGE_ORDER.map((stage, i) => {
//       const units = cumulative[stage];
//       const pct = item.totalQty > 0 ? Math.min(100, Math.round((units / item.totalQty) * 100)) : 0;
//       const unitsAt = getUnitsAtStage(stage, i);
//       const isCompleted = units >= item.totalQty;
//       const isRunning = unitsAt > 0 && !isCompleted;
//       return { stage, units, pct, unitsAt, isCompleted, isRunning };
//     });

//     const itemPct = item.totalQty > 0 ? Math.round((shipped / item.totalQty) * 100) : 0;
//     return { item, cumulative, stages, shipped, itemPct };
//   });

//   const overallPct = totalQty > 0 ? Math.round((totalShipped / totalQty) * 100) : 0;

//   // Deadline countdown
//   const now = new Date();
//   const deadlineDate = new Date(order.deadline);
//   const diffMs = deadlineDate.getTime() - now.getTime();
//   const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
//   const isOverdue = diffDays < 0;
//   const isUrgent = !isOverdue && diffDays <= 7;

//   const timeAgo = (d: Date): string => {
//     const sec = Math.floor((Date.now() - d.getTime()) / 1000);
//     if (sec < 60) return "just now";
//     if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
//     if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
//     return `${Math.floor(sec / 86400)}d ago`;
//   };

//   // Shared style vars
//   const cardStyle = {
//     background: "#0d1635",
//     border: "1px solid rgba(255,255,255,0.06)",
//     borderRadius: "16px",
//     padding: "24px",
//     marginBottom: "20px",
//   } as const;

//   const labelStyle = {
//     fontSize: "10px",
//     fontWeight: 700,
//     color: "#7F89AC",
//     textTransform: "uppercase" as const,
//     letterSpacing: "1.5px",
//     margin: "0 0 6px",
//     fontFamily: "system-ui,sans-serif",
//   };

//   const valueStyle = {
//     fontSize: "15px",
//     fontWeight: 600,
//     color: "#dbe1ff",
//     margin: 0,
//     fontFamily: "system-ui,sans-serif",
//   };

//   return (
//     <div style={{ minHeight: "100vh", background: "#060e22", color: "#dbe1ff", fontFamily: "system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif" }}>

//       {/* ── Header ── */}
//       <header style={{ borderBottom: "1px solid rgba(255,255,255,0.05)", padding: "16px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", background: "#0a1228", position: "sticky", top: 0, zIndex: 10 }}>
//         <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
//           <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: "linear-gradient(135deg,#CC3CFE,#7133D4)", display: "flex", alignItems: "center", justifyContent: "center" }}>
//             <Building2 style={{ width: "18px", height: "18px", color: "#fff" }} />
//           </div>
//           <div>
//             <p style={{ margin: 0, fontSize: "13px", fontWeight: 700, color: "#ffffff" }}>{organization.name}</p>
//             <p style={{ margin: 0, fontSize: "10px", color: "#7F89AC", textTransform: "uppercase", letterSpacing: "1px" }}>Production Partner</p>
//           </div>
//         </div>
//         <p style={{ margin: 0, fontSize: "10px", color: "#3d4869", textTransform: "uppercase", letterSpacing: "2px" }}>Powered by Threadline</p>
//       </header>

//       <main style={{ maxWidth: "820px", margin: "0 auto", padding: "32px 20px 60px" }}>

//         {/* ── Order Summary Card ── */}
//         <div style={{ ...cardStyle, background: "linear-gradient(135deg,#0f1d3d,#0d1635)", border: "1px solid rgba(204,60,254,0.15)" }}>
//           <div style={{ display: "flex", flexWrap: "wrap", gap: "24px", justifyContent: "space-between" }}>
//             <div>
//               <p style={{ ...labelStyle }}>PO Number</p>
//               <h1 style={{ margin: "0 0 6px", fontSize: "28px", fontWeight: 900, color: "#ffffff", letterSpacing: "-0.5px" }}>
//                 {order.poNumber ?? "—"}
//               </h1>
//               <p style={{ margin: 0, fontSize: "14px", color: "#d5c0d6" }}>
//                 {order.buyerName}
//                 {order.buyerRepresentative ? ` · ${order.buyerRepresentative}` : ""}
//               </p>
//             </div>

//             {/* Deadline */}
//             <div style={{ textAlign: "right" }}>
//               <p style={{ ...labelStyle }}>Delivery Deadline</p>
//               <div style={{ display: "flex", alignItems: "center", gap: "8px", justifyContent: "flex-end" }}>
//                 <Calendar style={{ width: "16px", height: "16px", color: "#20C3FC" }} />
//                 <p style={{ margin: 0, fontSize: "18px", fontWeight: 700, color: "#dbe1ff" }}>
//                   {deadlineDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
//                 </p>
//               </div>
//               <p style={{ margin: "6px 0 0", fontSize: "13px", fontWeight: 700, color: isOverdue ? "#f87171" : isUrgent ? "#FDB62A" : "#34d399" }}>
//                 {isOverdue ? `${Math.abs(diffDays)} days overdue` : isUrgent ? `⚠ ${diffDays} days — URGENT` : `${diffDays} days remaining`}
//               </p>
//             </div>
//           </div>

//           {/* Detail pills */}
//           <div style={{ marginTop: "20px", display: "flex", flexWrap: "wrap", gap: "10px" }}>
//             {order.paymentTerms && (
//               <span style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "8px", padding: "4px 12px", fontSize: "12px", color: "#d5c0d6" }}>
//                 💳 {order.paymentTerms}
//               </span>
//             )}
//             {order.incoterms && (
//               <span style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "8px", padding: "4px 12px", fontSize: "12px", color: "#d5c0d6" }}>
//                 🚢 {order.incoterms}
//               </span>
//             )}
//             {order.portOfLoading && (
//               <span style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "8px", padding: "4px 12px", fontSize: "12px", color: "#d5c0d6" }}>
//                 📦 {order.portOfLoading}
//               </span>
//             )}
//           </div>
//         </div>

//         {/* ── Overall Progress ── */}
//         <div style={{ ...cardStyle }}>
//           <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "16px" }}>
//             <div>
//               <p style={{ ...labelStyle }}>Overall Completion</p>
//               <p style={{ margin: 0, fontSize: "32px", fontWeight: 900, color: "#CC3CFE", lineHeight: 1 }}>{overallPct}%</p>
//               <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#7F89AC" }}>
//                 {totalShipped.toLocaleString()} / {totalQty.toLocaleString()} units shipped
//               </p>
//             </div>
//             <div style={{ textAlign: "right" }}>
//               <Package style={{ width: "32px", height: "32px", color: "#CC3CFE", opacity: 0.5 }} />
//             </div>
//           </div>
//           {/* Progress bar */}
//           <div style={{ background: "#081027", borderRadius: "8px", height: "12px", overflow: "hidden" }}>
//             <div style={{ height: "100%", width: `${overallPct}%`, background: "linear-gradient(90deg,#CC3CFE,#7133D4)", borderRadius: "8px", transition: "width 0.5s" }} />
//           </div>
//           {mostRecentLog && (
//             <p style={{ margin: "10px 0 0", fontSize: "11px", color: "#7F89AC", display: "flex", alignItems: "center", gap: "4px" }}>
//               <Clock style={{ width: "11px", height: "11px" }} />
//               Last updated {timeAgo(mostRecentLog)} by {organization.name}
//             </p>
//           )}
//         </div>

//         {/* ── Per-Style Cards ── */}
//         <h2 style={{ margin: "0 0 16px", fontSize: "14px", fontWeight: 700, color: "#7F89AC", textTransform: "uppercase", letterSpacing: "2px" }}>
//           Style Breakdown
//         </h2>

//         {lineItemsData.map(({ item, stages, shipped, itemPct }) => (
//           <div key={item.id} style={{ ...cardStyle }}>
//             {/* Style header */}
//             <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "20px", flexWrap: "wrap", gap: "12px" }}>
//               <div>
//                 <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
//                   <h3 style={{ margin: 0, fontSize: "17px", fontWeight: 800, color: "#ffffff" }}>{item.styleName}</h3>
//                   <span style={{ fontSize: "10px", background: "rgba(32,195,252,0.1)", color: "#20C3FC", border: "1px solid rgba(32,195,252,0.2)", borderRadius: "6px", padding: "2px 8px", fontWeight: 700 }}>
//                     {item.itemCode}
//                   </span>
//                 </div>
//                 <p style={{ margin: 0, fontSize: "12px", color: "#7F89AC" }}>
//                   {[item.fabricType, item.color, item.fabricGsm ? `${item.fabricGsm} GSM` : null].filter(Boolean).join(" · ")}
//                 </p>
//               </div>
//               <div style={{ textAlign: "right" }}>
//                 <p style={{ margin: 0, fontSize: "22px", fontWeight: 900, color: itemPct >= 100 ? "#4ade80" : "#CC3CFE" }}>{itemPct}%</p>
//                 <p style={{ margin: "2px 0 0", fontSize: "11px", color: "#7F89AC" }}>{shipped.toLocaleString()} / {item.totalQty.toLocaleString()} shipped</p>
//               </div>
//             </div>

//             {/* Stage bars */}
//             <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
//               {stages.map(({ stage, units, pct, unitsAt, isCompleted, isRunning }) => {
//                 const color = STAGE_COLORS[stage] ?? "#CC3CFE";
//                 return (
//                   <div key={stage}>
//                     <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "5px" }}>
//                       <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
//                         {isCompleted ? (
//                           <CheckCircle2 style={{ width: "14px", height: "14px", color: "#4ade80" }} />
//                         ) : isRunning ? (
//                           <PlayCircle style={{ width: "14px", height: "14px", color }} />
//                         ) : (
//                           <Circle style={{ width: "14px", height: "14px", color: "#3d4869" }} />
//                         )}
//                         <span style={{ fontSize: "12px", fontWeight: 600, color: isCompleted ? "#4ade80" : isRunning ? color : "#7F89AC" }}>
//                           {stage.replace(/_/g, " ")}
//                         </span>
//                         {isRunning && unitsAt > 0 && (
//                           <span style={{ fontSize: "10px", background: `${color}18`, color, border: `1px solid ${color}30`, borderRadius: "6px", padding: "1px 7px", fontWeight: 700 }}>
//                             {unitsAt.toLocaleString()} units here
//                           </span>
//                         )}
//                       </div>
//                       <span style={{ fontSize: "12px", fontWeight: 700, color: isCompleted ? "#4ade80" : "#7F89AC" }}>{pct}%</span>
//                     </div>
//                     <div style={{ background: "#081027", borderRadius: "6px", height: "6px", overflow: "hidden" }}>
//                       <div style={{ height: "100%", width: `${pct}%`, background: isCompleted ? "#4ade80" : color, borderRadius: "6px", transition: "width 0.5s" }} />
//                     </div>
//                     {!isCompleted && (
//                       <p style={{ margin: "3px 0 0", fontSize: "10px", color: "#3d4869" }}>
//                         {units.toLocaleString()} / {item.totalQty.toLocaleString()} logged
//                       </p>
//                     )}
//                   </div>
//                 );
//               })}
//             </div>
//           </div>
//         ))}

//         {/* ── Footer ── */}
//         <footer style={{ marginTop: "40px", padding: "24px", background: "#0d1635", border: "1px solid rgba(255,255,255,0.06)", borderRadius: "16px", textAlign: "center" }}>
//           <p style={{ margin: "0 0 8px", fontSize: "13px", color: "#7F89AC" }}>
//             This order portal was shared by <strong style={{ color: "#dbe1ff" }}>{organization.name}</strong>.<br />
//             For questions, contact them directly.
//           </p>
//           <p style={{ margin: "0 0 16px", fontSize: "12px", color: "#3d4869" }}>
//             Link expires {invite.expiresAt.toLocaleDateString("en-US", { dateStyle: "long" })}
//           </p>
//           <p style={{ margin: 0, fontSize: "10px", color: "#3d4869", textTransform: "uppercase", letterSpacing: "2px" }}>
//             Powered by Threadline Textile OS
//           </p>
//         </footer>
//       </main>
//     </div>
//   );
// }























import { verifyBuyerToken } from "@/app/actions/buyer";
import { STAGE_ORDER } from "@/lib/stage-order";
import { Lock, Calendar, Package, Building2, ExternalLink, Clock, CheckCircle2, PlayCircle, Circle } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Order Tracking — Threadline",
  description: "Live production progress for your order.",
};

// ─── Expired / Invalid Page ───────────────────────────────────────────────────

function ExpiredPage({ message, factoryName }: { message: string; factoryName?: string }) {
  return (
    <div style={{ minHeight: "100vh", background: "#060e22", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}>
      <div style={{ background: "#0d1635", border: "1px solid rgba(255,255,255,0.06)", borderRadius: "20px", padding: "48px 36px", maxWidth: "440px", width: "100%", textAlign: "center" }}>
        <div style={{ width: "72px", height: "72px", borderRadius: "50%", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 24px" }}>
          <Lock style={{ width: "32px", height: "32px", color: "#f87171" }} />
        </div>
        <h1 style={{ margin: "0 0 12px", fontSize: "24px", fontWeight: 800, color: "#ffffff", fontFamily: "system-ui,sans-serif" }}>
          Link Invalid or Expired
        </h1>
        <p style={{ margin: "0 0 24px", fontSize: "15px", color: "#d5c0d6", lineHeight: 1.6, fontFamily: "system-ui,sans-serif" }}>
          {message}
        </p>
        {factoryName && (
          <p style={{ margin: 0, fontSize: "13px", color: "#7F89AC", fontFamily: "system-ui,sans-serif" }}>
            Please contact <strong style={{ color: "#dbe1ff" }}>{factoryName}</strong> for a new tracking link.
          </p>
        )}
        <p style={{ marginTop: "32px", fontSize: "11px", color: "#3d4869", textTransform: "uppercase", letterSpacing: "2px", fontFamily: "system-ui,sans-serif" }}>
          Powered by Threadline
        </p>
      </div>
    </div>
  );
}

// ─── Stage Color Coding ─────────────────────────────────────────────────

const STAGE_COLORS: Record<string, string> = {
  CUTTING: "#20C3FC",
  STITCHING: "#CC3CFE",
  DYEING_PRINTING: "#FDB62A",
  FINISHING: "#a78bfa",
  QC: "#34d399",
  PACKED: "#fb7185",
  SHIPPED: "#4ade80",
};

// ─── Main Page ────────────────────────────────────────────────────────────────

export default async function BuyerPortalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const result = await verifyBuyerToken(token);

  if ("error" in result) {
    return <ExpiredPage message={result.error ?? "This link is no longer valid."} />;
  }

  const invite = result.invite!;
  const order = result.order!;
  const organization = result.organization!;

  // ── Compute metrics ──────────────────────────────────────────────────────
  let totalQty = 0;
  let totalShipped = 0;
  let mostRecentLog: Date | null = null;

  const lineItemsData = order.lineItems.map((item) => {
    const cumulative: Record<string, number> = {};
    STAGE_ORDER.forEach((s) => (cumulative[s] = 0));

    for (const log of item.stageProgress) {
      cumulative[log.stage] = (cumulative[log.stage] ?? 0) + log.quantity;
      const logDate = new Date(log.loggedAt);
      if (!mostRecentLog || logDate > mostRecentLog) mostRecentLog = logDate;
    }

    const getUnitsAtStage = (stage: string, i: number): number => {
      const next = STAGE_ORDER[i + 1];
      return Math.max(0, cumulative[stage] - (next ? cumulative[next] : 0));
    };

    const shipped = cumulative["SHIPPED"] ?? 0;
    totalQty += item.totalQty;
    totalShipped += shipped;

    const stages = STAGE_ORDER.map((stage, i) => {
      const units = cumulative[stage];
      const pct = item.totalQty > 0 ? Math.min(100, Math.round((units / item.totalQty) * 100)) : 0;
      const unitsAt = getUnitsAtStage(stage, i);
      const isCompleted = units >= item.totalQty;
      const isRunning = unitsAt > 0 && !isCompleted;
      return { stage, units, pct, unitsAt, isCompleted, isRunning };
    });

    const itemPct = item.totalQty > 0 ? Math.round((shipped / item.totalQty) * 100) : 0;
    return { item, cumulative, stages, shipped, itemPct };
  });

  const overallPct = totalQty > 0 ? Math.round((totalShipped / totalQty) * 100) : 0;

  // Deadline countdown
  const now = new Date();
  const deadlineDate = new Date(order.deadline);
  const diffMs = deadlineDate.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  const isOverdue = diffDays < 0;
  const isUrgent = !isOverdue && diffDays <= 7;

  const timeAgo = (d: Date): string => {
    const sec = Math.floor((Date.now() - d.getTime()) / 1000);
    if (sec < 60) return "just now";
    if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
    if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
    return `${Math.floor(sec / 86400)}d ago`;
  };

  // Shared style vars
  const cardStyle = {
    background: "#0d1635",
    border: "1px solid rgba(255,255,255,0.06)",
    borderRadius: "16px",
    padding: "24px",
    marginBottom: "20px",
  } as const;

  const labelStyle = {
    fontSize: "10px",
    fontWeight: 700,
    color: "#7F89AC",
    textTransform: "uppercase" as const,
    letterSpacing: "1.5px",
    margin: "0 0 6px",
    fontFamily: "system-ui,sans-serif",
  };

  const valueStyle = {
    fontSize: "15px",
    fontWeight: 600,
    color: "#dbe1ff",
    margin: 0,
    fontFamily: "system-ui,sans-serif",
  };

  return (
    <div style={{ minHeight: "100vh", background: "#060e22", color: "#dbe1ff", fontFamily: "system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif" }}>

      {/* ── Header ── */}
      <header style={{ borderBottom: "1px solid rgba(255,255,255,0.05)", padding: "16px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", background: "#0a1228", position: "sticky", top: 0, zIndex: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: "linear-gradient(135deg,#CC3CFE,#7133D4)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Building2 style={{ width: "18px", height: "18px", color: "#fff" }} />
          </div>
          <div>
            <p style={{ margin: 0, fontSize: "13px", fontWeight: 700, color: "#ffffff" }}>{organization.name}</p>
            <p style={{ margin: 0, fontSize: "10px", color: "#7F89AC", textTransform: "uppercase", letterSpacing: "1px" }}>Production Partner</p>
          </div>
        </div>
        <p style={{ margin: 0, fontSize: "10px", color: "#3d4869", textTransform: "uppercase", letterSpacing: "2px" }}>Powered by Threadline</p>
      </header>

      <main style={{ maxWidth: "820px", margin: "0 auto", padding: "32px 20px 60px" }}>

        {/* ── Order Summary Card ── */}
        <div style={{ ...cardStyle, background: "linear-gradient(135deg,#0f1d3d,#0d1635)", border: "1px solid rgba(204,60,254,0.15)" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "24px", justifyContent: "space-between" }}>
            <div>
              <p style={{ ...labelStyle }}>PO Number</p>
              <h1 style={{ margin: "0 0 6px", fontSize: "28px", fontWeight: 900, color: "#ffffff", letterSpacing: "-0.5px" }}>
                {order.poNumber ?? "—"}
              </h1>
              <p style={{ margin: 0, fontSize: "14px", color: "#d5c0d6" }}>
                {order.buyerName}
                {order.buyerRepresentative ? ` · ${order.buyerRepresentative}` : ""}
              </p>
            </div>

            {/* Deadline */}
            <div style={{ textAlign: "right" }}>
              <p style={{ ...labelStyle }}>Delivery Deadline</p>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", justifyContent: "flex-end" }}>
                <Calendar style={{ width: "16px", height: "16px", color: "#20C3FC" }} />
                <p style={{ margin: 0, fontSize: "18px", fontWeight: 700, color: "#dbe1ff" }}>
                  {deadlineDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                </p>
              </div>
              <p style={{ margin: "6px 0 0", fontSize: "13px", fontWeight: 700, color: isOverdue ? "#f87171" : isUrgent ? "#FDB62A" : "#34d399" }}>
                {isOverdue ? `${Math.abs(diffDays)} days overdue` : isUrgent ? `⚠ ${diffDays} days — URGENT` : `${diffDays} days remaining`}
              </p>
            </div>
          </div>

          {/* Detail pills */}
          <div style={{ marginTop: "20px", display: "flex", flexWrap: "wrap", gap: "10px" }}>
            {order.paymentTerms && (
              <span style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "8px", padding: "4px 12px", fontSize: "12px", color: "#d5c0d6" }}>
                💳 {order.paymentTerms}
              </span>
            )}
            {order.incoterms && (
              <span style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "8px", padding: "4px 12px", fontSize: "12px", color: "#d5c0d6" }}>
                🚢 {order.incoterms}
              </span>
            )}
            {order.portOfLoading && (
              <span style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "8px", padding: "4px 12px", fontSize: "12px", color: "#d5c0d6" }}>
                📦 {order.portOfLoading}
              </span>
            )}
          </div>
        </div>

        {/* ── Overall Progress ── */}
        <div style={{ ...cardStyle }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "16px" }}>
            <div>
              <p style={{ ...labelStyle }}>Overall Completion</p>
              <p style={{ margin: 0, fontSize: "32px", fontWeight: 900, color: "#CC3CFE", lineHeight: 1 }}>{overallPct}%</p>
              <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#7F89AC" }}>
                {totalShipped.toLocaleString()} / {totalQty.toLocaleString()} units shipped
              </p>
            </div>
            <div style={{ textAlign: "right" }}>
              <Package style={{ width: "32px", height: "32px", color: "#CC3CFE", opacity: 0.5 }} />
            </div>
          </div>
          {/* Progress bar */}
          <div style={{ background: "#081027", borderRadius: "8px", height: "12px", overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${overallPct}%`, background: "linear-gradient(90deg,#CC3CFE,#7133D4)", borderRadius: "8px", transition: "width 0.5s" }} />
          </div>
          {mostRecentLog && (
            <p style={{ margin: "10px 0 0", fontSize: "11px", color: "#7F89AC", display: "flex", alignItems: "center", gap: "4px" }}>
              <Clock style={{ width: "11px", height: "11px" }} />
              Last updated {timeAgo(mostRecentLog)} by {organization.name}
            </p>
          )}
        </div>

        {/* ── Per-Style Cards ── */}
        <h2 style={{ margin: "0 0 16px", fontSize: "14px", fontWeight: 700, color: "#7F89AC", textTransform: "uppercase", letterSpacing: "2px" }}>
          Style Breakdown
        </h2>

        {lineItemsData.map(({ item, stages, shipped, itemPct }) => (
          <div key={item.id} style={{ ...cardStyle }}>
            {/* Style header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "20px", flexWrap: "wrap", gap: "12px" }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
                  <h3 style={{ margin: 0, fontSize: "17px", fontWeight: 800, color: "#ffffff" }}>{item.styleName}</h3>
                  <span style={{ fontSize: "10px", background: "rgba(32,195,252,0.1)", color: "#20C3FC", border: "1px solid rgba(32,195,252,0.2)", borderRadius: "6px", padding: "2px 8px", fontWeight: 700 }}>
                    {item.itemCode}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: "12px", color: "#7F89AC" }}>
                  {[item.fabricType, item.color, item.fabricGsm ? `${item.fabricGsm} GSM` : null].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div style={{ textAlign: "right" }}>
                <p style={{ margin: 0, fontSize: "22px", fontWeight: 900, color: itemPct >= 100 ? "#4ade80" : "#CC3CFE" }}>{itemPct}%</p>
                <p style={{ margin: "2px 0 0", fontSize: "11px", color: "#7F89AC" }}>{shipped.toLocaleString()} / {item.totalQty.toLocaleString()} shipped</p>
              </div>
            </div>

            {/* Stage bars */}
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {stages.map(({ stage, units, pct, unitsAt, isCompleted, isRunning }) => {
                const color = STAGE_COLORS[stage] ?? "#CC3CFE";
                return (
                  <div key={stage}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "5px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        {isCompleted ? (
                          <CheckCircle2 style={{ width: "14px", height: "14px", color: "#4ade80" }} />
                        ) : isRunning ? (
                          <PlayCircle style={{ width: "14px", height: "14px", color }} />
                        ) : (
                          <Circle style={{ width: "14px", height: "14px", color: "#3d4869" }} />
                        )}
                        <span style={{ fontSize: "12px", fontWeight: 600, color: isCompleted ? "#4ade80" : isRunning ? color : "#7F89AC" }}>
                          {stage.replace(/_/g, " ")}
                        </span>
                        {isRunning && unitsAt > 0 && (
                          <span style={{ fontSize: "10px", background: `${color}18`, color, border: `1px solid ${color}30`, borderRadius: "6px", padding: "1px 7px", fontWeight: 700 }}>
                            {unitsAt.toLocaleString()} units here
                          </span>
                        )}
                      </div>
                      <span style={{ fontSize: "12px", fontWeight: 700, color: isCompleted ? "#4ade80" : "#7F89AC" }}>{pct}%</span>
                    </div>
                    <div style={{ background: "#081027", borderRadius: "6px", height: "6px", overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${pct}%`, background: isCompleted ? "#4ade80" : color, borderRadius: "6px", transition: "width 0.5s" }} />
                    </div>
                    {!isCompleted && (
                      <p style={{ margin: "3px 0 0", fontSize: "10px", color: "#3d4869" }}>
                        {units.toLocaleString()} / {item.totalQty.toLocaleString()} logged
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {/* ── Footer ── */}
        <footer style={{ marginTop: "40px", padding: "24px", background: "#0d1635", border: "1px solid rgba(255,255,255,0.06)", borderRadius: "16px", textAlign: "center" }}>
          <p style={{ margin: "0 0 8px", fontSize: "13px", color: "#7F89AC" }}>
            This order portal was shared by <strong style={{ color: "#dbe1ff" }}>{organization.name}</strong>.<br />
            For questions, contact them directly.
          </p>
          <p style={{ margin: "0 0 16px", fontSize: "12px", color: "#3d4869" }}>
            Link expires {invite.expiresAt.toLocaleDateString("en-US", { dateStyle: "long" })}
          </p>
          <p style={{ margin: 0, fontSize: "10px", color: "#3d4869", textTransform: "uppercase", letterSpacing: "2px" }}>
            Powered by Threadline Textile OS
          </p>
        </footer>
      </main>
    </div>
  );
}