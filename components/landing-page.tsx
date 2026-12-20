import Link from "next/link";
import { PageBackdrop } from "@/components/page-backdrop";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import {
  EXAMPLE_DOCUMENTS,
  EXAMPLE_QUERIES,
  PRODUCT_CAPABILITIES,
  PRODUCT_DESCRIPTION,
  PRODUCT_TAGLINE,
  WORKFLOW_STEPS,
} from "@/lib/landing-content";

export function LandingPage() {
  return (
    <div className="relative flex min-h-full flex-col">
      <PageBackdrop />
      <SiteHeader />

      <main className="flex-1">
        <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:pb-20 lg:pt-20">
          <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-12">
            <div>
              <p className="inline-flex rounded-full border border-border bg-surface/80 px-3 py-1 text-xs font-medium text-accent backdrop-blur">
                RAG chat for onboarded teams
              </p>
              <h1 className="mt-5 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl lg:text-[3.25rem] lg:leading-[1.05]">
                Chat with your company knowledge{" "}
                <span className="text-accent">like a teammate would.</span>
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-7 text-muted sm:text-lg">
                {PRODUCT_DESCRIPTION}
              </p>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
                {PRODUCT_TAGLINE}
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/workspace"
                  className="inline-flex items-center justify-center rounded-xl bg-accent px-5 py-3 text-sm font-medium text-accent-foreground hover:bg-accent-hover"
                >
                  Try the workspace
                </Link>
                <a
                  href="#examples"
                  className="inline-flex items-center justify-center rounded-xl border border-border bg-surface px-5 py-3 text-sm font-medium text-foreground hover:bg-surface-hover"
                >
                  See example queries
                </a>
              </div>

              <ul className="mt-8 grid gap-3 sm:grid-cols-3">
                {PRODUCT_CAPABILITIES.map((item) => (
                  <li
                    key={item}
                    className="rounded-xl border border-border bg-surface/70 px-3 py-3 text-sm leading-6 text-muted backdrop-blur"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-border bg-surface/90 p-5 shadow-panel backdrop-blur sm:p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
                How it works
              </p>
              <ol className="mt-4 space-y-4">
                {WORKFLOW_STEPS.map((step, index) => (
                  <li
                    key={step.title}
                    className="flex gap-4 rounded-xl border border-border bg-surface-muted p-4"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent">
                      {index + 1}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {step.title}
                      </p>
                      <p className="mt-1 text-sm leading-6 text-muted">
                        {step.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="mt-5 rounded-xl border border-dashed border-border-strong bg-surface-muted p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Preview response
                </p>
                <p className="mt-2 text-sm leading-6 text-foreground">
                  HubSpot integrations should backoff exponentially when a 429
                  response is returned, starting at 2 seconds and capped at 60
                  seconds.
                </p>
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <span className="rounded-md bg-accent-soft px-2 py-1 text-accent">
                    hubspot-api-guide.md
                  </span>
                  <span className="rounded-md bg-surface px-2 py-1 text-muted">
                    92% relevant
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="examples"
          className="border-y border-border/80 bg-surface/50 py-14 sm:py-16"
        >
          <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-border bg-surface p-6 shadow-panel">
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                Example documents
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                OpsRecall works best with operational content your team already
                maintains.
              </p>
              <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                {EXAMPLE_DOCUMENTS.map((document) => (
                  <li
                    key={document}
                    className="rounded-lg border border-border bg-surface-muted px-3 py-2.5 text-sm text-foreground"
                  >
                    {document}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-border bg-surface p-6 shadow-panel">
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                Example queries
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                Ask questions the way your team already talks about internal
                processes.
              </p>
              <ul className="mt-5 space-y-3">
                {EXAMPLE_QUERIES.map((query) => (
                  <li
                    key={query}
                    className="rounded-xl border border-border bg-surface-muted px-4 py-3 text-sm leading-6 text-foreground"
                  >
                    “{query}”
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16">
          <div className="rounded-2xl border border-border bg-surface p-6 text-center shadow-panel sm:p-10">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Ready to search your knowledge base?
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-muted sm:text-base">
              Open the workspace to upload documents, run natural-language
              searches, and review grounded answers with source citations.
            </p>
            <Link
              href="/workspace"
              className="mt-6 inline-flex items-center justify-center rounded-xl bg-accent px-5 py-3 text-sm font-medium text-accent-foreground hover:bg-accent-hover"
            >
              Launch OpsRecall
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}