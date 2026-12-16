import { leadSchema } from "@/lib/leads/schema";
import { sendReportEmail } from "@/lib/server/email";
import { BodyTooLarge, clientKey, json, readJson, withinLimits } from "@/lib/server/request";
import { getStore } from "@/lib/server/store";

export async function POST(request: Request) {
  const store = getStore();
  if (!store) return json({ ok: false, message: "Saving reports by email isn't available right now." }, 503);

  let body: unknown;
  try {
    body = await readJson(request, 4_096);
  } catch (error) {
    return json({ ok: false, message: error instanceof BodyTooLarge ? "Too much data." : "Invalid request." }, 400);
  }

  const parsed = leadSchema.safeParse(body);
  if (!parsed.success) return json({ ok: false, message: parsed.error.issues[0].message }, 400);
  const { website, ...lead } = parsed.data;

  // Honeypot filled: answer like a success so the bot learns nothing.
  if (website) return json({ ok: true });

  try {
    if (!(await withinLimits(store, "leads", clientKey(request)))) {
      return json({ ok: false, message: "Too many sign-ups from your network. Try again in a few minutes." }, 429);
    }
    const report = await store.getReport(lead.reportId);
    if (!report) return json({ ok: false, message: "We couldn't find that report." }, 404);

    await store.saveLead(lead);
    const emailed = await sendReportEmail(lead.email, report, lead.kind);
    return json({ ok: true, emailed });
  } catch (error) {
    console.error("lead capture failed", error);
    return json({ ok: false, message: "We couldn't save that just now. Please try again." }, 503);
  }
}
