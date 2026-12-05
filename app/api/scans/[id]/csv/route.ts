import { NextResponse } from "next/server"
import { demoMode, isSignedIn } from "@/lib/auth"
import { one } from "@/lib/db"
import { areasFor, getBusiness, promptsFor, type ScanRow } from "@/lib/businesses"
import { scanJobs } from "@/lib/scan"
import { summarizeScan } from "@/lib/aggregate"
import { competitorsCsv, csvFilename, questionsCsv, sourcesCsv, type CsvKind } from "@/lib/csv"

export const dynamic = "force-dynamic"

/** GET /api/scans/:id/csv?kind=questions|competitors|sources */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isSignedIn()) && !demoMode()) return NextResponse.json({ error: "Sign in first." }, { status: 401 })
  const { id } = await params
  const scan = await one<ScanRow>("SELECT * FROM scans WHERE id = ?", id)
  const business = scan && (await getBusiness(scan.business_id))
  if (!scan || !business) return NextResponse.json({ error: "Scan not found." }, { status: 404 })

  const kind = (new URL(req.url).searchParams.get("kind") ?? "questions") as CsvKind
  const jobs = await scanJobs(id)
  let body: string
  if (kind === "competitors") body = competitorsCsv(summarizeScan(jobs))
  else if (kind === "sources") body = sourcesCsv(summarizeScan(jobs))
  else body = questionsCsv(jobs, await promptsFor(business.id), await areasFor(business.id))

  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${csvFilename(business.name, scan.created_at, kind)}"`,
    },
  })
}
