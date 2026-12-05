// The white-label client report: a private link anyone with it can open, with
// the agency's name and logo and no mention of where the data came from.
// "Save as PDF" prints the same page.

import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { areasFor, businessByReportToken, promptsFor } from "@/lib/businesses"
import { history, trend } from "@/lib/history"
import { getBrand } from "@/lib/brand"
import { Results } from "@/components/results"
import { TrendChart } from "@/components/trend-chart"
import { PrintButton } from "./print-button"

export const dynamic = "force-dynamic"

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const b = await businessByReportToken((await params).token)
  return { title: b ? `AI visibility report: ${b.name}` : "Report", robots: { index: false, follow: false } }
}

export default async function ReportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const b = await businessByReportToken(token)
  if (!b) notFound()
  const [brand, past, prompts, areas] = await Promise.all([getBrand(), history(b.id), promptsFor(b.id), areasFor(b.id)])
  const latest = past[0]

  return (
    <div style={{ ["--color-brand" as string]: brand.color }} className="min-h-screen bg-white">
      <div className="mx-auto max-w-5xl px-6 py-10">
        <header className="flex items-center justify-between border-b border-slate-200 pb-6">
          <div className="flex items-center gap-3">
            {brand.logo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={brand.logo} alt={brand.name} className="h-10 w-auto" />
            )}
            {brand.name && <span className="text-lg font-semibold">{brand.name}</span>}
          </div>
          <PrintButton />
        </header>

        <div className="mt-8">
          <p className="eyebrow">AI visibility report</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{b.name}</h1>
          <p className="text-slate-500">
            {b.city}
            {latest && <> · {new Date(latest.completed_at ?? latest.created_at).toLocaleDateString("en-US", { dateStyle: "long" })}</>}
          </p>
          <p className="mt-4 max-w-3xl text-slate-700">
            When people ask ChatGPT, Gemini or Google&apos;s AI for a business like this one, how often is {b.name} recommended,
            and who is recommended instead? Each question below was asked several times on each AI, because answers change
            from one ask to the next.
          </p>
        </div>

        {latest ? (
          <div className="mt-8 space-y-6">
            <Results summary={latest.summary} platforms={JSON.parse(latest.platforms)} prompts={prompts} areas={areas} businessName={b.name} />
            {past.length > 1 && (
              <section className="card">
                <h2 className="text-lg font-semibold">Over time</h2>
                <div className="mt-4">
                  <TrendChart points={trend(past)} />
                </div>
              </section>
            )}
          </div>
        ) : (
          <p className="mt-10 text-slate-500">No results yet.</p>
        )}
      </div>
    </div>
  )
}
