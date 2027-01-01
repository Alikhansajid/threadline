import { z } from "zod";

const text = z.string().nullish().transform(v=>v ?? "");
const amount = z.coerce.number().finite().default(0);
const yarn = z.object({id:text,count:z.coerce.string().default(""),usagePercent:amount,bagRate:amount});
const measurement = z.object({id:text,name:text,gsm:amount,length:amount,lMargin:amount,width:amount,wMargin:amount,pcs:amount});
const accessory = z.object({id:text,item:text,price:amount});

function rows<T>(schema: z.ZodType<T>, value: unknown): T[] {
  const data: unknown = typeof value === "string" && value.trim() ? JSON.parse(value) : value;
  return z.array(schema).parse(data ?? []);
}

export const yarnRows = (value: unknown) => rows(yarn,value);
export const measurements = (value: unknown) => rows(measurement,value);
export const accessoryRows = (value: unknown) => rows(accessory,value);

export type CostEstimate = {
  styleName:string; description:string; quantity:number; targetPrice?:number;
  components: {
    fabrics: { fabricType:string; weight:number;unit:string;rate:number }[];
    trims: { item:string;qty:number;unit:string;rate:number }[];
    processing: Record<"cutting"|"stitching"|"printing"|"washing"|"finishing", number>;
    overhead: Record<"packing"|"freight"|"bankChargesPercent"|"agentCommissionPercent",number>;
  };
  totalCostPerUnit:number; suggestedPrice:number; marginPercent:number; profitPerUnit:number;
  createdAt?: Date; factoryName?: string;
};

// Persisted usage is a percentage, and yarn prices are per bag.
export function yarnRate(value: unknown, weight: number) {
  if (!(weight > 0)) return 0;
  return yarnRows(value).reduce((total,row)=>total+row.usagePercent*row.bagRate/100,0)/weight;
}
export function ribRate(sheet: import("@prisma/client").CostingSheet) {
  const yarn = yarnRate(sheet.ribYarnComponents,sheet.bagWeightKg);
  const knit = (yarn + sheet.ribKnittingRate) * (1 + sheet.ribKnittingWastage);
  return (knit + sheet.ribDyeingRate) * (1 + sheet.ribDyeingWastage) + sheet.ribAOP;
}
