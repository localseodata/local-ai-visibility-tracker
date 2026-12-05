import Link from "next/link"
import { categoryOf, listBusinesses } from "@/lib/businesses"
import { history } from "@/lib/history"
import { pct } from "@/lib/aggregate"
import { requireViewer } from "@/lib/auth"

export default async function HomePage() {
  const { canEdit } = await requireViewer()
  const businesses = await listBusinesses()
  const latest = await Promise.all(businesses.map(async (b) => (await history(b.id))[0]))

  if (!businesses.length && !canEdit) {
    return <p className="py-16 text-center text-slate-500">The demo has no businesses yet.</p>
  }

  if (!businesses.length) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center">
        <p className="eyebrow">Get started</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">When people ask AI for a business like yours, are you named?</h1>
        <p className="mt-4 text-slate-600">
          Add a business, pick the questions its customers ask and the areas it serves, and run a scan on ChatGPT, Gemini and
          Google AI Mode. A quick scan costs about 90 credits ($0.45).
        </p>
        <Link href="/businesses/new" className="btn mt-8">
          Add a business
        </Link>
      </div>
    )
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Businesses</h1>
        {canEdit && (
          <Link href="/businesses/new" className="btn">
            Add a business
          </Link>
        )}
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {businesses.map((b, i) => {
          const s = latest[i]
          return (
            <Link key={b.id} href={`/businesses/${b.id}`} className="card block transition hover:border-slate-400">
              <p className="eyebrow">{categoryOf(b).label}</p>
              <p className="mt-1 text-lg font-semibold">{b.name}</p>
              <p className="text-sm text-slate-500">{b.city}</p>
              <div className="mt-4 flex items-end justify-between">
                <div>
                  <p className="text-3xl font-bold tracking-tight">{s ? pct(s.summary.overall.rate) : "–"}</p>
                  <p className="text-xs text-slate-500">{s ? "of answers name it" : "Not scanned yet"}</p>
                </div>
                {b.monitor_id && <span className="rounded bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">Weekly</span>}
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
