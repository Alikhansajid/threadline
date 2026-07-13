import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getOrderById } from "@/app/actions/order";
import EditOrderClient from "./EditOrderClient";

export default async function EditOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { userId, orgId } = await auth();
  if (!userId) redirect("/sign-in");
  if (!orgId) redirect("/onboarding");

  const { id } = await params;

  const { order, error } = await getOrderById(id);

  if (error || !order) {
    redirect("/dashboard/orders");
  }

  const hasProgress = order.lineItems.some((item: any) => item.stageProgress && item.stageProgress.length > 0);

  return (
    <EditOrderClient 
      initialOrder={order} 
      hasProgress={hasProgress} 
    />
  );
}
