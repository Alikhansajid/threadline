import { redirect } from "next/navigation";
import { getOrgContext } from "@/lib/auth-helpers";
import { getExternalFactories, getExternalOrders } from "@/app/actions/portal";
import { BuyerModeClient } from "@/components/BuyerModeClient";

export default async function SuppliersPage({searchParams}:{searchParams:Promise<import("@/lib/paging").ListParams>}) {
  const {isOwner}=await getOrgContext();
  if (!isOwner) redirect("/dashboard/operations");
  const [factories, orders] = await Promise.all([getExternalFactories(), getExternalOrders(await searchParams)]);
  if (!factories.data || !orders.data || !orders.stats) return <p>Supplier records unavailable.</p>;
  return <BuyerModeClient stats={orders.stats} initialFactories={factories.data} initialOrders={orders.data} />;
}
