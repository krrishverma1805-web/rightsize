import "server-only";
import { cacheLife } from "next/cache";
import { REPORT_ID_PATTERN } from "./ids";
import { getStore, type StoredReport } from "./store";

/**
 * Reports never change after they are written, so a public report is cached
 * for as long as the platform allows. Errors aren't cached (they throw).
 */
export async function loadReport(id: string): Promise<StoredReport | null> {
  "use cache";
  cacheLife("max");
  if (!REPORT_ID_PATTERN.test(id)) return null;
  const store = getStore();
  if (!store) return null;
  return store.getReport(id);
}
