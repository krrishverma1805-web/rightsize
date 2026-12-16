import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Results } from "@/components/results/Results";
import { formatCentsShort } from "@/lib/format";
import { loadReport } from "@/lib/server/reports";
import { SITE_NAME } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/r/[id]">): Promise<Metadata> {
  const { id } = await params;
  const report = await loadReport(id);
  if (!report) return { title: "Report not found", robots: { index: false } };

  const { currentCents, optimisedCents } = report.result;
  const annual = formatCentsShort((currentCents - optimisedCents) * 12);
  const title = `${annual} a year to save on this LLM bill`;
  const description = `${formatCentsShort(currentCents)}/mo today → ${formatCentsShort(optimisedCents)}/mo optimised. See the models and pricing levers behind it, then price your own workload with ${SITE_NAME}.`;

  return {
    title,
    description,
    // Reports are public but personal-ish: shareable, not search results.
    robots: { index: false, follow: true },
    openGraph: { title, description, url: `/r/${id}`, type: "article" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default function ReportPage({ params }: PageProps<"/r/[id]">) {
  return (
    <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-5 py-10">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          {SITE_NAME}
        </Link>
        <Link href="/#calculator" className="btn-primary">
          Price your own workload
        </Link>
      </header>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-paper" aria-hidden />}>
        <Report params={params} />
      </Suspense>
    </main>
  );
}

async function Report({ params }: { params: PageProps<"/r/[id]">["params"] }) {
  const { id } = await params;
  const report = await loadReport(id);
  if (!report) notFound();

  const created = new Date(report.createdAt).toLocaleDateString("en-US", { dateStyle: "medium" });
  return (
    <article className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">LLM cost report</h1>
        <p className="mt-1 text-sm text-muted">
          Shared report created {created}. Contact details are never shown on public reports.
        </p>
      </div>
      <Results result={report.result} workload={report.workload} shared />
      <div className="rounded-2xl border border-brand/30 bg-brand-soft p-6">
        <h2 className="text-lg font-semibold">What would your bill look like?</h2>
        <p className="mt-1 text-sm text-muted">
          Describe your workload in a sentence. Free, no sign-up, about a minute.
        </p>
        <Link href="/#calculator" className="btn-primary mt-4">
          Price my workload
        </Link>
      </div>
    </article>
  );
}
