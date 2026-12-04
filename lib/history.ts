import "server-only"
import { summarizeScan, type ScanSummary } from "./aggregate"
import { scanJobs } from "./scan"
import { scansFor, type ScanRow } from "./businesses"
import type { TrendPoint } from "@/components/trend-chart"

export interface ScanWithSummary extends ScanRow {
  summary: ScanSummary
}

/** Every finished scan for a business, newest first, with its sums. */
export async function history(businessId: string): Promise<ScanWithSummary[]> {
  const scans = (await scansFor(businessId)).filter((s) => s.status === "complete")
  const out: ScanWithSummary[] = []
  for (const s of scans.slice(0, 52)) out.push({ ...s, summary: summarizeScan(await scanJobs(s.id)) })
  return out
}

export function trend(scans: ScanWithSummary[]): TrendPoint[] {
  return [...scans].reverse().map((s) => ({
    at: s.completed_at ?? s.created_at,
    rates: Object.fromEntries(Object.entries(s.summary.byPlatform).map(([p, r]) => [p, r.rate])),
  }))
}
