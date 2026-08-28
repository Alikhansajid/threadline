import { Suspense } from "react";
import { getOrgContext } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { Loader2 } from "lucide-react";
import QuotationDetailClient from "@/components/QuotationDetailClient";

export const metadata = {
  title: "Quotation Details | Threadline SAAS",
  description: "View quotation details, pricing slabs, revision history, and order conversion options.",
};

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function QuotationDetailPage({ params }: PageProps) {
  const { id } = await params;
  const { organization, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    redirect("/dashboard");
  }

  const quotation = await prisma.quotation.findUnique({
    where: { id },
    include: {
      inquiry: true,
      costingSheet: true,
      revisions: {
        orderBy: { revisionNumber: "desc" },
        include: { slabs: true },
      },
    },
  });

  if (!quotation || quotation.organizationId !== organization.id) {
    redirect("/dashboard/merchandising?tab=quote");
  }

  // Fetch audit logs for this specific Quotation
  const auditLogs = await prisma.auditLog.findMany({
    where: {
      organizationId: organization.id,
      entityId: id,
      entityType: "Quotation",
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[600px]">
          <Loader2 className="h-8 w-8 animate-spin text-[#8BC53D]" />
        </div>
      }
    >
      <QuotationDetailClient quotation={quotation} auditLogs={auditLogs} />
    </Suspense>
  );
}
