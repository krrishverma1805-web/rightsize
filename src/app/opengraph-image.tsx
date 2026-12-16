import { OG_SIZE, reportImage } from "@/lib/og";

export const alt = "Rightsize: your LLM bill, minus the models you don't need";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return reportImage(null);
}
