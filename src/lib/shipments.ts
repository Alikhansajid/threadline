import { cache } from "react";
import { prisma } from "@/lib/prisma";

export const shipmentsReady = cache(async () => {
  const [row] = await prisma.$queryRaw<{ ready: boolean }[]>`
    SELECT to_regclass('"ShipmentPlan"') IS NOT NULL AND to_regclass('"Dispatch"') IS NOT NULL AS ready`;
  return row.ready;
});

export function balance(ordered: number, packed: number, dispatches: { pieces: number }[]) {
  const shipped = dispatches.reduce((sum, d) => sum + d.pieces, 0);
  return { ordered, packed, shipped, remaining: ordered - shipped,
    available: Math.max(0, Math.min(ordered, packed) - shipped) };
}
