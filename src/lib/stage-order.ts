export const STAGE_ORDER = [
  "CUTTING",
  "STITCHING",
  "DYEING_PRINTING",
  "FINISHING",
  "QC",
  "PACKED",
  "SHIPPED",
] as const;

export type OrderStageType = typeof STAGE_ORDER[number];
