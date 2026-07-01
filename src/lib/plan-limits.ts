import { PlanTier } from "@prisma/client";

export const PLAN_LIMITS = {
  STARTER: {
    maxUsers: 2,
    maxActiveOrders: 20,
    maxBuyerInvites: 3,
    excelImport: false,
    fabricInventory: false,
    realtimeBuyerPortal: false,
    analytics: false,
  },
  GROWTH: {
    maxUsers: 10,
    maxActiveOrders: Infinity,
    maxBuyerInvites: Infinity,
    excelImport: true,
    fabricInventory: true,
    realtimeBuyerPortal: true,
    analytics: true,
  },
  SCALE: {
    maxUsers: Infinity,
    maxActiveOrders: Infinity,
    maxBuyerInvites: Infinity,
    excelImport: true,
    fabricInventory: true,
    realtimeBuyerPortal: true,
    analytics: true,
    prioritySupport: true,
  },
} as const;

export function getPlanLimits(plan: PlanTier) {
  return PLAN_LIMITS[plan];
}
