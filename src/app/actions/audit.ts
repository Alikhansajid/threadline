import "server-only";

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
  previousState?: unknown;
  newState?: unknown;
  metadata?: unknown;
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
        previousState: params.previousState == null ? undefined : JSON.parse(JSON.stringify(params.previousState)) as import("@prisma/client").Prisma.InputJsonValue,
        newState: params.newState == null ? undefined : JSON.parse(JSON.stringify(params.newState)) as import("@prisma/client").Prisma.InputJsonValue,
        metadata: params.metadata == null ? undefined : JSON.parse(JSON.stringify(params.metadata)) as import("@prisma/client").Prisma.InputJsonValue,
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
  } catch {
    return { error: "Failed to fetch audit logs" };
  }
}
