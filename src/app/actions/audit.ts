"use server";

import { prisma } from "@/lib/prisma";
import { getOrgContext } from "@/lib/auth-helpers";

export type AuditModule = "T_AND_A" | "SAMPLE" | "QUOTATION" | "BOM" | "PACKING" | "ORDER";

export async function recordAuditEvent(params: {
  organizationId: string;
  userId?: string | null;
  userEmail?: string | null;
  module: AuditModule;
  entityType: string;
  entityId: string;
  action: string;
  previousState?: any;
  newState?: any;
  metadata?: any;
}) {
  try {
    return await prisma.auditLog.create({
      data: {
        organizationId: params.organizationId,
        userId: params.userId || null,
        userEmail: params.userEmail || null,
        module: params.module,
        entityType: params.entityType,
        entityId: params.entityId,
        action: params.action,
        previousState: params.previousState ? params.previousState : undefined,
        newState: params.newState ? params.newState : undefined,
        metadata: params.metadata ? params.metadata : undefined,
      },
    });
  } catch (err) {
    console.error("Failed to record audit log:", err);
    return null;
  }
}

export async function getAuditLogsForEntity(params: {
  entityType?: string;
  entityId?: string;
  module?: AuditModule;
}) {
  const { organization } = await getOrgContext();

  try {
    const logs = await prisma.auditLog.findMany({
      where: {
        organizationId: organization.id,
        ...(params.entityType ? { entityType: params.entityType } : {}),
        ...(params.entityId ? { entityId: params.entityId } : {}),
        ...(params.module ? { module: params.module } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return { success: true, logs };
  } catch (err: any) {
    return { error: err.message || "Failed to fetch audit logs" };
  }
}
