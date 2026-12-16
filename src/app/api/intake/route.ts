import { runIntake } from "@/lib/intake/run";
import { intakeConfig } from "@/lib/server/env";
import { BodyTooLarge, clientKey, json, readJson } from "@/lib/server/request";
import { getStore } from "@/lib/server/store";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await readJson(request, 8_192);
  } catch (error) {
    const message = error instanceof BodyTooLarge ? "That description is too long." : "Invalid request.";
    return json({ ok: false, code: "bad_request", message }, 400);
  }

  try {
    const { status, ...result } = await runIntake(body, {
      config: intakeConfig(),
      store: getStore(),
      fetchImpl: fetch,
      clientKey: clientKey(request),
    });
    return json(result, status);
  } catch (error) {
    // Store outage (rate limit or spend counter unreadable): fail closed.
    console.error("intake route failed", error);
    return json(
      {
        ok: false,
        code: "upstream_error",
        message: "The AI intake is unavailable right now. The form below works the same without it.",
      },
      503,
    );
  }
}
