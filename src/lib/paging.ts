export type ListParams = Record<string, string | string[] | undefined>;
export function textParam(value: unknown) {
  return typeof value === "string" ? value.trim().slice(0,160) : "";
}
export function pageNumber(value: unknown) {
  const n=Number(textParam(value));
  return Number.isSafeInteger(n) && n>0 && n<=1000000 ? n : 1;
}
export function windowFor(page: number, size=10) {
  return {skip:(page-1)*size, take:size};
}
export function containsText(q:string) {
  return {contains:q.replace(/[\\%_]/g,"\\$&"),mode:"insensitive" as const};
}
