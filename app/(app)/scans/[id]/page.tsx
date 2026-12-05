import Link from "next/link"
import { notFound } from "next/navigation"
import { one } from "@/lib/db"
import { areasFor, getBusiness, promptsFor, type ScanRow } from "@/lib/businesses"
import { scanJobs } from "@/lib/scan"
import { PLATFORM_LABEL, summarizeScan } from "@/lib/aggregate"
import { Results } from "@/components/results"
import { ScanProgress } from "@/components/scan-progress"
import { CsvLinks } from "@/components/csv-links"
import { requireViewer } from "@/lib/auth"

export default async function ScanPage({ params }: { params: Promise<{ id: string }> }) {
  const { canEdit } = await requireViewer()
  const { id } = await params
  const scan = await one<ScanRow>("SELECT * FROM scans WHERE id = ?", id)
  if (!scan) notFound()
  const b = await getBusiness(scan.business_id)
  if (!b) notFound()
  const [jobs, prompts, areas] = await Promise.all([scanJobs(id), promptsFor(b.id), areasFor(b.id)])
  const summary = summarizeScan(jobs)
  const failed = jobs.filter((j) => j.status === "failed")

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/businesses/${b.id}`} className="text-sm text-slate-500 hover:underline">
          ← {b.name}
        </Link>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">
          Scan · {new Date(scan.created_at).toLocaleString()}
        </h1>
        <p className="text-sm text-slate-500">
          {jobs.length} questions · asked {scan.samples} times each · {scan.source === "weekly" ? "weekly re-run" : `about ${scan.credits} credits`}
        </p>
      </div>

      {scan.status === "running" &&
        (canEdit ? (
          <ScanProgress scanId={id} total={jobs.length} />
        ) : (
          <div className="card text-sm text-slate-600">This scan is still running. Check back in a few minutes.</div>
        ))}
      {scan.status === "complete" && (
        <p className="text-sm">
          <CsvLinks scanId={id} />
        </p>
      )}
      {scan.status === "failed" && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          No answers came back. {failed[0]?.error}
        </div>
      )}
      {failed.length > 0 && scan.status === "complete" && (
        <p className="text-sm text-amber-700">
          {failed.length} of {jobs.length} questions didn&apos;t come back ({failed[0].error}). The results use the rest.
        </p>
      )}

      {summary.overall.answered > 0 && (
        <Results summary={summary} platforms={JSON.parse(scan.platforms)} prompts={prompts} areas={areas} businessName={b.name} />
      )}

      {scan.source !== "weekly" && jobs.some((j) => j.result?.runs.length) && (
        <section className="card">
          <h2 className="text-lg font-semibold">Every answer</h2>
          <div className="mt-4 space-y-3">
            {jobs
              .filter((j) => j.result?.runs.length)
              .map((j) => (
                <details key={j.id} className="rounded-lg border border-slate-200 p-3">
                  <summary className="cursor-pointer text-sm">
                    <span className="font-medium">{PLATFORM_LABEL[j.platform]}</span>
                    {j.location && <span className="text-slate-500"> · from {j.location}</span>} · {j.keyword}{" "}
                    <span className="text-slate-500">
                      ({j.runs_named} of {j.runs_answered} named {b.name})
                    </span>
                  </summary>
                  <ol className="mt-3 space-y-3 text-sm">
                    {j.result!.runs.map((r) => (
                      <li key={r.run} className="border-l-2 pl-3" style={{ borderColor: r.named ? "#10b981" : "#e2e8f0" }}>
                        <p className="text-xs text-slate-500">
                          Answer {r.run}: {r.named ? `named #${r.rank}` : "not named"}
                        </p>
                        {r.names.length > 0 && <p className="mt-1">Recommended: {r.names.join(", ")}</p>}
                        {r.excerpt && <p className="mt-1 whitespace-pre-line text-slate-500">{r.excerpt}…</p>}
                      </li>
                    ))}
                  </ol>
                </details>
              ))}
          </div>
        </section>
      )}
    </div>
  )
}
