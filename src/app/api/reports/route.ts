import { analyseWorkload } from "@/lib/engine/optimize";
import { reportId } from "@/lib/server/ids";
import { BodyTooLarge, clientKey, json, readJson, withinLimits } from "@/lib/server/request";
import { getStore } from "@/lib/server/store";
import { workloadSchema } from "@/lib/workload/schema";

/**
 * Save a report and return its public id. The server recomputes the result
 * from the workload; numbers sent by the browser are never trusted.
 */
export async function POST(request: Request) {
  const store = getStore();
  if (!store) {
    return json({ message: "Shareable links aren't available right now. Your report below is complete." }, 503);
  }

  let body: unknown;
  try {
    body = await readJson(request, 16_384);
  } catch (error) {
    return json({ message: error instanceof BodyTooLarge ? "Workload too large." : "Invalid request." }, 400);
  }

  const parsed = workloadSchema.safeParse((body as { workload?: unknown })?.workload);
  if (!parsed.success) return json({ message: "That workload didn't validate." }, 400);

  try {
    if (!(await withinLimits(store, "reports", clientKey(request)))) {
      return json({ message: "Too many reports from your network in the last hour. Try again later." }, 429);
    }
    const workload = parsed.data;
    const id = reportId();
    await store.saveReport({
      id,
      createdAt: new Date().toISOString(),
      workload,
      result: analyseWorkload(workload),
    });
    return json({ id }, 201);
  } catch (error) {
    console.error("save report failed", error);
    return json({ message: "We couldn't save a shareable link right now. Your report below is complete." }, 503);
  }
}
