import { z } from "zod";

export const SPEND_BANDS = [
  "Under $1k",
  "$1k–$5k",
  "$5k–$25k",
  "$25k–$100k",
  "Over $100k",
] as const;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

export const leadSchema = z.object({
  reportId: z.string().regex(/^[A-Za-z0-9]{10}$/, "Unknown report"),
  kind: z.enum(["report", "price-alert"]),
  email: z.email("Enter a valid email address").max(254),
  company: optionalText(120),
  role: optionalText(120),
  spendBand: z.enum(SPEND_BANDS).optional().nullable().transform((v) => v ?? null),
  wantsCall: z.boolean().default(false),
  /** Honeypot. Any value means a bot; we pretend it worked and drop it. */
  website: z.string().max(200).optional().nullable(),
});

export type LeadInput = z.infer<typeof leadSchema>;
