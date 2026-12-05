// A scan's results: share of answers naming the business by platform, prompt
// and area, who is named instead, and which sources the AIs leaned on. Used
// by the scan page and the white-label report.

import { PLATFORM_LABEL, pct, type Rate, type ScanSummary } from "@/lib/aggregate"

function heat(rate: number | null | undefined): string {
  if (rate === null || rate === undefined) return "bg-slate-100 text-slate-400"
  if (rate >= 0.6) return "bg-emerald-500 text-white"
  if (rate >= 0.4) return "bg-emerald-300 text-emerald-950"
  if (rate >= 0.2) return "bg-amber-200 text-amber-950"
  if (rate > 0) return "bg-orange-200 text-orange-950"
  return "bg-rose-200 text-rose-950"
}

function RateCell({ r }: { r?: Rate }) {
  return (
    <td className="px-2 py-1.5 text-center">
      <span
        className={`inline-block min-w-14 rounded-md px-2 py-1 text-sm font-semibold ${heat(r?.rate)}`}
        title={r ? `${r.named} of ${r.answered} answers` : "Not checked"}
      >
        {pct(r?.rate)}
      </span>
    </td>
  )
}

export function Results({
  summary,
  platforms,
  prompts,
  areas,
  businessName,
}: {
  summary: ScanSummary
  platforms: string[]
  prompts: { id: string; text: string }[]
  areas: { id: string; name: string }[]
  businessName: string
}) {
  const areaRows = areas.filter((a) => summary.byArea[a.id])
  const areaPlatforms = platforms.filter((p) => areaRows.some((a) => summary.byArea[a.id]?.[p]))
  return (
    <div className="space-y-6">
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="card">
          <p className="eyebrow">All AIs</p>
          <p className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{pct(summary.overall.rate)}</p>
          <p className="mt-1 text-sm text-slate-500">
            of {summary.overall.answered} answers named {businessName}
          </p>
        </div>
        {platforms.map((p) => (
          <div className="card" key={p}>
            <p className="eyebrow">{PLATFORM_LABEL[p] ?? p}</p>
            <p className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{pct(summary.byPlatform[p]?.rate)}</p>
            <p className="mt-1 text-sm text-slate-500">
              {summary.byPlatform[p] ? `${summary.byPlatform[p].named} of ${summary.byPlatform[p].answered} answers` : "No answers yet"}
            </p>
          </div>
        ))}
      </section>

      <section className="card overflow-x-auto">
        <h2 className="text-lg font-semibold">By question</h2>
        <p className="mt-1 text-sm text-slate-500">Share of answers that recommended {businessName}.</p>
        <table className="mt-4 w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-left text-slate-500">
              <th className="py-2 pr-4 font-medium">Question</th>
              {platforms.map((p) => (
                <th key={p} className="px-2 py-2 text-center font-medium">
                  {PLATFORM_LABEL[p] ?? p}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {prompts
              .filter((q) => summary.byPrompt[q.id])
              .map((q) => (
                <tr key={q.id} className="border-t border-slate-100">
                  <td className="py-2 pr-4 text-slate-800">{q.text.replaceAll("{area}", "[area]")}</td>
                  {platforms.map((p) => (
                    <RateCell key={p} r={summary.byPrompt[q.id]?.[p]} />
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </section>

      {areaRows.length > 0 && (
        <section className="card overflow-x-auto">
          <h2 className="text-lg font-semibold">By area</h2>
          <p className="mt-1 text-sm text-slate-500">
            Google AI Mode is checked from each area. ChatGPT and Gemini are asked with each area named in the question.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {areaRows.map((a) => {
              const r = summary.byArea[a.id]
              const main = r.google_ai_mode ?? Object.values(r)[0]
              return (
                <div key={a.id} className={`rounded-lg p-3 ${heat(main?.rate)}`}>
                  <p className="truncate text-xs font-medium opacity-90" title={a.name}>
                    {a.name}
                  </p>
                  <p className="text-2xl font-bold">{pct(main?.rate)}</p>
                  <p className="text-[11px] opacity-80">{r.google_ai_mode ? "Google AI Mode" : PLATFORM_LABEL[Object.keys(r)[0]]}</p>
                </div>
              )
            })}
          </div>
          {areaPlatforms.length > 1 && (
            <table className="mt-5 w-full min-w-[480px] text-sm">
              <thead>
                <tr className="text-left text-slate-500">
                  <th className="py-2 pr-4 font-medium">Area</th>
                  {areaPlatforms.map((p) => (
                    <th key={p} className="px-2 py-2 text-center font-medium">
                      {PLATFORM_LABEL[p]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {areaRows.map((a) => (
                  <tr key={a.id} className="border-t border-slate-100">
                    <td className="py-2 pr-4">{a.name}</td>
                    {areaPlatforms.map((p) => (
                      <RateCell key={p} r={summary.byArea[a.id]?.[p]} />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="text-lg font-semibold">Named instead</h2>
          <p className="mt-1 text-sm text-slate-500">The businesses the AIs recommended, by how often.</p>
          {summary.competitors.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No other businesses were named.</p>
          ) : (
            <ol className="mt-4 space-y-2">
              {summary.competitors.slice(0, 12).map((c, i) => (
                <li key={c.name} className="flex items-center gap-3 text-sm">
                  <span className="w-5 text-right font-mono text-xs text-slate-400">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {c.name}
                    {c.domain && <span className="ml-2 text-xs text-slate-400">{c.domain}</span>}
                  </span>
                  <span className="relative h-2 w-24 overflow-hidden rounded bg-slate-100">
                    <span className="absolute inset-y-0 left-0 bg-slate-500" style={{ width: `${Math.min(100, c.share * 100)}%` }} />
                  </span>
                  <span className="w-10 text-right font-semibold">{pct(c.share)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="card">
          <h2 className="text-lg font-semibold">Sources the AIs cited</h2>
          <p className="mt-1 text-sm text-slate-500">Get listed and reviewed on these sites to give the AIs a reason to name you.</p>
          {summary.sources.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No sources were cited in these answers.</p>
          ) : (
            <ol className="mt-4 space-y-2">
              {summary.sources.slice(0, 12).map((s) => (
                <li key={s.domain} className="flex items-center gap-3 text-sm">
                  <span className="min-w-0 flex-1 truncate">{s.domain}</span>
                  <span className="text-xs text-slate-500">{s.answers} answers</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  )
}
