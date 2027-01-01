import { orderIndex } from "@/lib/order-index";
import { getOrgContext } from "@/lib/auth-helpers";
import type { ListParams } from "@/lib/paging";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getActiveOrdersWithLineItems } from "@/app/actions/progress";
import ProgressClient from "./ProgressClient";

export default async function GarmentProgressPage({searchParams}:{searchParams:Promise<ListParams>}) {
  const params=await searchParams;
  const {orderId}=params;
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  if (!session.user.organizationId) redirect("/onboarding");

  const index=await orderIndex(await getOrgContext(),params,false,true);
  const {orders:activeOrders}=await getActiveOrdersWithLineItems(index.ids);
  if(orderId && !activeOrders.length && !params.q) return <p role="status">No active production stages for this order.</p>;
  const currentUserFullname = `${session.user.firstName || ""} ${session.user.lastName || ""}`.trim() || session.user.email || "User";

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto w-full min-h-[34rem] h-[calc(100dvh-10rem)] flex flex-col">
      <div>
        <h2 className="text-3xl font-bold text-slate-900 tracking-tight">Production tracking</h2>
        <p className="text-slate-600 mt-1">
          Select a style and record output for a production stage.
        </p>
      </div>

      <ProgressClient
        initialOrders={activeOrders} total={index.total}
        currentUserFullname={currentUserFullname}
      />
    </div>
  );
}
