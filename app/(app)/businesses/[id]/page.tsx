import Link from "next/link"
import { notFound } from "next/navigation"
import { areasFor, categoryOf, getBusiness, promptsFor, scansFor } from "@/lib/businesses"
import { history, trend } from "@/lib/history"
import { syncWeekly, weeklyOptions } from "@/lib/monitor"
import { CATEGORIES, suggestions } from "@/lib/prompts"
import { requireViewer } from "@/lib/auth"
import { balance } from "@/lib/lsd"
import { pct, PLATFORM_LABEL } from "@/lib/aggregate"
import { addAreaAction, deleteAreaAction, deleteBusinessAction, deletePromptAction } from "@/app/actions"
import { PromptHelper } from "@/components/prompt-helper"
import { ScanForm, WeeklyForm } from "@/components/scan-form"
import { TrendChart } from "@/components/trend-chart"
import { Results } from "@/components/results"
import { EditBusiness } from "@/components/edit-business"
import { CsvLinks } from "@/components/csv-links"

export default async function BusinessPage({ params }: { params: Promise<{ id: string }> }) {
  const { canEdit } = await requireViewer()
  const { id } = await params
  const b = await getBusiness(id)
  if (!b) notFound()
  if (b.monitor_id) await syncWeekly(b)

  const [prompts, areas, scans, past, weekly, credits] = await Promise.all([
    promptsFor(b.id),
    areasFor(b.id),
    scansFor(b.id),
    history(b.id),
    weeklyOptions(b.id),
    canEdit ? balance() : Promise.resolve(null),
  ])
  const cat = categoryOf(b)
  const running = scans.find((s) => s.status === "running")
  const latest = past[0]

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">{cat.label}</p>
          <h1 className="text-3xl font-bold tracking-tight">{b.name}</h1>
          <p className="text-slate-500">
            {b.city}
            {b.domain && <> · {b.domain}</>}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={`/r/${b.report_token}`} className="btn-ghost" target="_blank">
            Client report
          </Link>
        </div>
      </div>

      {canEdit && (
        <details className="card group">
          <summary className="cursor-pointer text-sm font-semibold text-slate-700">Edit business details</summary>
          <div className="mt-4">
            <EditBusiness
              business={{ id: b.id, name: b.name, city: b.city, website: b.website }}
              categories={CATEGORIES.map((c) => ({ id: c.id, label: c.label }))}
              category={cat}
            />
          </div>
        </details>
      )}

      {running && (
        <Link href={`/scans/${running.id}`} className="block rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
          A scan is running. <span className="font-semibold underline">See its progress →</span>
        </Link>
      )}

      {latest ? (
        <section>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-semibold">Latest results</h2>
            <div className="flex flex-wrap items-baseline gap-4 text-sm">
              <CsvLinks scanId={latest.id} />
              <Link href={`/scans/${latest.id}`} className="text-brand hover:underline">
                {new Date(latest.completed_at ?? latest.created_at).toLocaleDateString()} · every answer →
              </Link>
            </div>
          </div>
          <Results
            summary={latest.summary}
            platforms={JSON.parse(latest.platforms)}
            prompts={prompts}
            areas={areas}
            businessName={b.name}
          />
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="text-lg font-semibold">Questions</h2>
          <p className="mt-1 text-sm text-slate-500">
            {canEdit ? "1–5 questions is plenty to start. Each is asked on every AI you scan." : "Each is asked on every AI, in every area."}
          </p>
          {prompts.length > 0 && (
            <ul className="mt-4 divide-y divide-slate-100">
              {prompts.map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                  <span>{p.text}</span>
                  {canEdit && (
                    <form action={deletePromptAction}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="business_id" value={b.id} />
                      <button className="text-xs text-slate-400 hover:text-red-600">Remove</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
          {canEdit && (
            <div className="mt-4">
              <PromptHelper
                businessId={b.id}
                city={b.city}
                suggestions={suggestions(cat.id, cat.label)}
                existing={prompts.map((p) => p.text)}
              />
            </div>
          )}
        </section>

        <section className="card">
          <h2 className="text-lg font-semibold">Areas</h2>
          <p className="mt-1 text-sm text-slate-500">
            Towns, neighborhoods or ZIP codes{canEdit ? " you serve" : ""}. Google AI Mode is checked from each one; ChatGPT
            and Gemini are asked with the area named in the question.{canEdit && ` Without areas, the scan uses ${b.city}.`}
          </p>
          {areas.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {areas.map((a) => (
                <li key={a.id} className="inline-flex items-center gap-1 rounded-full bg-slate-100 py-1 pl-3 pr-1 text-sm">
                  <span className={canEdit ? "" : "pr-2"}>{a.name}</span>
                  {canEdit && (
                    <form action={deleteAreaAction}>
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="business_id" value={b.id} />
                      <button
                        className="grid h-5 w-5 place-items-center rounded-full text-slate-400 hover:bg-slate-200 hover:text-red-600"
                        aria-label={`Remove ${a.name}`}
                      >
                        ×
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
          {canEdit && (
            <form action={addAreaAction} className="mt-4 space-y-2">
              <input type="hidden" name="business_id" value={b.id} />
              <textarea name="names" rows={3} className="input" placeholder={"Hyde Park\nSeminole Heights\n33606"} />
              <button className="btn-ghost">Add areas</button>
            </form>
          )}
        </section>
      </div>

      {canEdit && (
        <section className="card">
          <h2 className="text-lg font-semibold">Run a scan</h2>
          {prompts.length ? (
            <div className="mt-4">
              <ScanForm businessId={b.id} city={b.city} prompts={prompts} areas={areas} credits={credits} />
            </div>
          ) : (
            <p className="mt-2 text-sm text-slate-500">Add a question first.</p>
          )}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={`card ${canEdit ? "" : "lg:col-span-2"}`}>
          <h2 className="text-lg font-semibold">Over time</h2>
          <div className="mt-4">
            <TrendChart points={trend(past)} />
          </div>
          {past.length > 0 && (
            <table className="mt-4 w-full text-sm">
              <tbody>
                {past.slice(0, 8).map((s) => (
                  <tr key={s.id} className="border-t border-slate-100">
                    <td className="py-1.5">
                      <Link href={`/scans/${s.id}`} className="hover:underline">
                        {new Date(s.completed_at ?? s.created_at).toLocaleDateString()}
                      </Link>
                    </td>
                    <td className="text-slate-500">{s.source === "weekly" ? "Weekly" : "Manual"}</td>
                    {Object.entries(s.summary.byPlatform).map(([p, r]) => (
                      <td key={p} className="text-right text-slate-700" title={PLATFORM_LABEL[p]}>
                        {p === "google_ai_mode" ? "AI Mode" : PLATFORM_LABEL[p]} {pct(r.rate)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {canEdit && (
          <section className="card">
            <h2 className="text-lg font-semibold">Weekly re-runs and alerts</h2>
            <p className="mt-1 text-sm text-slate-500">
              Runs on your Local SEO Data account, so there&apos;s nothing to schedule on your host.
            </p>
            {prompts.length ? (
              <div className="mt-4">
                <WeeklyForm
                  businessId={b.id}
                  city={b.city}
                  prompts={prompts}
                  areas={areas}
                  enabled={!!b.monitor_id}
                  current={weekly}
                />
              </div>
            ) : (
              <p className="mt-2 text-sm text-slate-500">Add a question first.</p>
            )}
          </section>
        )}
      </div>

      {canEdit && (
        <form action={deleteBusinessAction} className="text-right">
          <input type="hidden" name="id" value={b.id} />
          <button className="text-sm text-slate-400 hover:text-red-600">Delete this business</button>
        </form>
      )}
    </div>
  )
}
