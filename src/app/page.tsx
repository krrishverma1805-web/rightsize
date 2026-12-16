import { Calculator } from "@/components/calculator/Calculator";
import { MODELS, PRICES_CHECKED } from "@/data/models";
import { intakeConfig } from "@/lib/server/env";
import { SITE_NAME } from "@/lib/site";

const FAQ = [
  {
    q: "Is my data stored?",
    a: "Your form lives in your browser until you press Calculate. We then save the workload (models, volumes, token counts) so your report has a link you can share. If you give us your email, it's stored separately and never appears on the public report. The plain-English box sends your description to one LLM provider to fill the form; we don't keep the text.",
  },
  {
    q: "How accurate is this?",
    a: `The arithmetic is exact for the numbers you enter, using each provider's published prices (checked ${PRICES_CHECKED}). The uncertain parts are your inputs and our assumptions: cache hit rate, the share of easy requests, and whether a cheaper model is good enough for you. All three are visible and adjustable. Treat the result as a shortlist to test, not a guarantee.`,
  },
  {
    q: "Why should I trust the model recommendations?",
    a: "We only recommend a model whose public benchmark score clears the bar for your task type and quality requirement. Every score and price links to its source, and models without a published score are never recommended.",
  },
  {
    q: "Does an AI decide what I should switch to?",
    a: "No. An LLM only turns your description into form fields, which you review. Costs, tiers and recommendations are plain code over a price table, so the same input always gives the same answer.",
  },
  {
    q: "Who is behind this?",
    a: "Rightsize is free. It's built for Meterline, which sells discounted committed-use LLM capacity and a routing gateway. If your savings are large, we'll offer a call; otherwise we'll leave you alone.",
  },
];

export default function Home() {
  const aiEnabled = intakeConfig() !== null;
  const providers = new Set(MODELS.map((m) => m.provider)).size;

  return (
    <>
      <a
        href="#calculator"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded-lg focus:bg-white focus:p-3"
      >
        Skip to the calculator
      </a>
      <header className="border-b border-line">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-4">
          <span className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <span aria-hidden className="size-3 rounded-sm bg-brand" />
            {SITE_NAME}
          </span>
          <a href="#faq" className="text-sm font-medium text-muted hover:text-ink">
            FAQ
          </a>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-5">
        <section className="py-12 sm:py-16">
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Your LLM bill, minus the models you don&apos;t need.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-muted">
            Describe your workload. See what you spend today, which cheaper models still meet your quality bar, and
            the caching, batch and routing savings you&apos;re missing.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
            <li>
              {MODELS.length} models from {providers} providers
            </li>
            <li>Prices checked {PRICES_CHECKED}</li>
            <li>Free, no sign-up</li>
          </ul>
        </section>

        <section id="calculator" aria-label="Calculator" className="scroll-mt-6 pb-16">
          <Calculator aiEnabled={aiEnabled} />
        </section>

        <section id="faq" aria-labelledby="faq-heading" className="scroll-mt-6 border-t border-line py-14">
          <h2 id="faq-heading" className="text-2xl font-semibold tracking-tight">
            Questions
          </h2>
          <dl className="mt-6 grid gap-6 sm:grid-cols-2">
            {FAQ.map(({ q, a }) => (
              <div key={q}>
                <dt className="font-semibold">{q}</dt>
                <dd className="mt-1 text-sm text-muted">{a}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap justify-between gap-2 px-5 py-6 text-xs text-muted">
          <span>
            {SITE_NAME} · a prototype for Meterline (a fictional company) · prices in USD, excluding tax
          </span>
          <a className="underline underline-offset-4" href="https://github.com/krrishverma1805-web/rightsize">
            Source on GitHub
          </a>
        </div>
      </footer>
    </>
  );
}
