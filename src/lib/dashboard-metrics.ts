const dayMs = 86_400_000;

export function dayDistance(start: Date, end: Date) {
  return Math.floor(end.getTime() / dayMs) - Math.floor(start.getTime() / dayMs);
}

type Summary = {
  id: string;
  deadline: Date;
  createdAt: Date;
  orderStatus: string;
  merchandiserUserId: string | null;
  lineItems: { totalQty: number }[];
};

export function fulfillment(order: Summary, dispatches: { shippedOn: Date; pieces: number }[]) {
  const totalQty = order.lineItems.reduce((sum, item) => sum + item.totalQty, 0);
  const shippedQty = dispatches.reduce((sum, item) => sum + item.pieces, 0);
  const last = dispatches.reduce<Date | null>((date, row) =>
    !date || row.shippedOn > date ? row.shippedOn : date, null);
  const completedOn = totalQty > 0 && totalQty === shippedQty ? last : null;
  const delta = completedOn ? dayDistance(order.deadline, completedOn) : null;
  return {
    isCompleted: !!completedOn || order.orderStatus === "COMPLETED",
    startedOn: order.createdAt, completedOn,
    leadTimeDays: completedOn ? Math.max(1,dayDistance(order.createdAt,completedOn)) : null,
    isOnTime: delta == null ? null : delta <= 0,
    daysDiff: Math.abs(delta ?? 0), totalQty, shippedQty,
    completedBy: null,
  };
}

export function onTimeRate(rows: { fulfillment: { isOnTime: boolean | null } }[]) {
  const measured = rows.filter(r => r.fulfillment.isOnTime !== null);
  if (!measured.length) return "—";
  return Math.round(100 * measured.filter(r => r.fulfillment.isOnTime).length / measured.length) + "%";
}

export function workload(orders: (Summary & { fulfillment: ReturnType<typeof fulfillment> })[], today: Date) {
  const groups = new Map<string | null, { active: number; overdue: number; due: number; pieces: number }>();
  const seen = new Set<string>();
  for (const o of orders) {
    if (seen.has(o.id) || o.fulfillment.isCompleted) continue;
    seen.add(o.id);
    const group = groups.get(o.merchandiserUserId) ?? { active: 0, overdue: 0, due: 0, pieces: 0 };
    group.active++;
    group.pieces += Math.max(0, o.fulfillment.totalQty - o.fulfillment.shippedQty);
    const days = dayDistance(today,o.deadline);
    if (days < 0) group.overdue++;
    else if (days < 7) group.due++;
    groups.set(o.merchandiserUserId, group);
  }
  return Array.from(groups, ([userId, values]) => ({ userId, ...values }))
    .sort((a,b) => b.overdue - a.overdue || b.due - a.due || b.active - a.active);
}

export function dispatchWeeks(records: {shippedOn:Date; pieces:number}[], today:Date) {
  const format = new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",timeZone:"UTC"});
  const bins = Array.from({length:8},(_,i)=>{
    const end = today.getTime() - (7-i)*7*dayMs;
    const start = end - 6*dayMs;
    return { label:format.format(start), end:format.format(end), pieces:0, shipments:0 };
  });
  for(const record of records) {
    const age = dayDistance(record.shippedOn,today);
    if(age < 0 || age >= 56) continue;
    const bin = bins[7-Math.floor(age/7)];
    bin.shipments++;
    bin.pieces+=record.pieces;
  }
  return bins;
}

export function deadlineWeeks(rows: { days:number; remaining:number }[], today:Date) {
  const bins = dispatchWeeks([],new Date(today.getTime()+55*dayMs));
  for (const row of rows) {
    if (row.days < 0 || row.days >= 56) continue;
    const bin = bins[Math.floor(row.days/7)];
    bin.pieces += row.remaining;
    bin.shipments++;
  }
  return bins.map(({label,end,pieces,shipments})=>({label,end,pieces,orders:shipments}));
}
