import { OG_SIZE, reportImage } from "@/lib/og";
import { loadReport } from "@/lib/server/reports";

// Same card as the Open Graph image; X reads twitter:image separately.
export const alt = "LLM cost report: annual savings figure";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return reportImage(await loadReport(id));
}
