import { z } from "zod";

const point = z.object({
  pointOfMeasure: z.string(),
  requiredValue: z.number(),
  actualValue: z.number(),
  tolerancePlus: z.number(),
  toleranceMinus: z.number(),
  uom: z.string(),
  passFail: z.enum(["PASS", "FAIL"]),
}).catchall(z.json());

const task = z.object({
  id: z.string(), description: z.string(), assigneeName: z.string(),
  dueDate: z.string().nullable(), priority: z.string(), status: z.string(),
  createdAt: z.string(), requester: z.string().nullable(),
}).catchall(z.json());

const comment = z.object({
  id: z.string(), authorName: z.string(), authorRole: z.string(),
  text: z.string(), isInternal: z.boolean(), createdAt: z.string(),
  attachments: z.array(z.string()).default([]),
}).catchall(z.json());

const quote = z.object({
  styleId: z.string().nullish(), buyerStyleCode: z.string().nullish(),
  status: z.string().nullish(), unitPrice: z.number().nullish(), notes: z.string().nullish(),
});

export type MeasurementPoint = z.infer<typeof point>;
export const points = (data: unknown) => point.array().parse(data ?? []);
export const tasks = (data: unknown) => task.array().parse(data ?? []);
export const comments = (data: unknown) => comment.array().parse(data ?? []);
export const prices = (data: unknown) => quote.array().parse(data ?? []);
export const sizes = (data: unknown) =>
  z.record(z.string(), z.coerce.number().int().nonnegative()).parse(data ?? {});

export function fields(value: unknown): Record<string, unknown> {
  return z.record(z.string(), z.unknown()).catch({}).parse(value);
}
