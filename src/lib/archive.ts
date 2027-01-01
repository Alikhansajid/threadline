import { textParam,pageNumber,type ListParams } from "./paging";
import type { SerializedCompletedOrder } from "@/components/CompletedOrdersSection";

// Reuse the dashboard's permission-filtered fulfillment data for the archive.
export function archivePage(orders:SerializedCompletedOrder[],today:string,p:ListParams){
    const period=p.period==="year"||p.period==="all"?p.period:"month";
    const debouncedQuery=textParam(p.archiveQuery).toLowerCase();
    const fulfillmentFilter=textParam(p.delivery)||"ALL";
    const leadTimeFilter=textParam(p.lead)||"ALL";
    const sortBy=textParam(p.sort)||"NEWEST";
    const prefix = today.slice(0, period === "month" ? 7 : 4);
    let result = orders.filter(order => period === "all" || order.completedOn?.startsWith(prefix));

    // 1. Text search across PO, Buyer, Style, Port, Incoterms
    if (debouncedQuery) {
      result = result.filter((o) => {
        const po = (o.poNumber || "").toLowerCase();
        const buyer = o.displayBuyer.toLowerCase();
        const style = o.styles.toLowerCase();
        const port = (o.portOfLoading || "").toLowerCase();
        const inco = (o.incoterms || "").toLowerCase();
        const terms = (o.paymentTerms || "").toLowerCase();

        return (
          po.includes(debouncedQuery) ||
          buyer.includes(debouncedQuery) ||
          style.includes(debouncedQuery) ||
          port.includes(debouncedQuery) ||
          inco.includes(debouncedQuery) ||
          terms.includes(debouncedQuery)
        );
      });
    }

    // 2. Fulfillment status filter
    if (fulfillmentFilter === "ON_TIME") {
      result = result.filter((o) => o.isOnTime);
    } else if (fulfillmentFilter === "DELAYED") {
      result = result.filter((o) => o.isOnTime===false);
    }

    // 3. Lead time filter
    if (leadTimeFilter === "FAST") {
      result = result.filter((o) => o.leadTimeDays <= 14);
    } else if (leadTimeFilter === "MEDIUM") {
      result = result.filter((o) => o.leadTimeDays > 14 && o.leadTimeDays <= 30);
    } else if (leadTimeFilter === "SLOW") {
      result = result.filter((o) => o.leadTimeDays > 30);
    }

    // 4. Sorting
    result.sort((a, b) => {
      if (sortBy === "NEWEST") {
        return new Date(b.completedOn || b.createdAt).getTime() - new Date(a.completedOn || a.createdAt).getTime();
      }
      if (sortBy === "OLDEST") {
        return new Date(a.completedOn || a.createdAt).getTime() - new Date(b.completedOn || b.createdAt).getTime();
      }
      if (sortBy === "FASTEST") {
        return a.leadTimeDays - b.leadTimeDays;
      }
      if (sortBy === "SLOWEST") {
        return b.leadTimeDays - a.leadTimeDays;
      }
      if (sortBy === "QTY") {
        return b.totalQty - a.totalQty;
      }
      return 0;
    });


    const totalPcs = result.reduce((sum, o) => sum + o.totalQty, 0);
    const avgCycle =
      result.length > 0
        ? Math.round(result.reduce((sum, o) => sum + o.leadTimeDays, 0) / result.length)
        : 0;
    const onTimeCount = result.filter((o) => o.isOnTime).length;
    const measured=result.filter(o=>o.isOnTime!==null).length;
    const onTimeRate =
      measured > 0 ? Math.round((onTimeCount / measured) * 100) + "%" : "N/A";


    const pageCount=Math.max(1,Math.ceil(result.length/10));
    const current=Math.min(pageCount,pageNumber(p.archive));
    const offset=(current-1)*10;
    return {period,debouncedQuery,fulfillmentFilter,leadTimeFilter,sortBy,metrics:{totalPcs,avgCycle,onTimeRate},
      pageCount,current,offset,visibleOrders:result.slice(offset,offset+10),total:orders.length,matched:result.length};
}
