import { SITE_NAME } from "@/lib/site";

export default function Home() {
  return (
    <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-5 py-16">
      <p className="text-sm font-semibold uppercase tracking-wide text-brand">{SITE_NAME}</p>
      <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
        Your LLM bill, minus the models you don&apos;t need.
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-muted">
        Describe your workload in plain English. See what you spend today, which cheaper models hold
        your quality bar, and the pricing levers you&apos;re missing.
      </p>
      <p className="mt-10 text-sm text-muted">The calculator is being built. Check back tomorrow.</p>
    </main>
  );
}
