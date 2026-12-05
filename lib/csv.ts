// CSV exports of a scan, for spreadsheets and client decks. Pure functions;
// covered by tests/csv.test.ts.

import { PLATFORM_LABEL, type JobRow, type ScanSummary } from "./aggregate.ts"

export type CsvKind = "questions" | "competitors" | "sources"

/** One CSV cell: quoted when needed, and guarded against formula injection. */
export function cell(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v)
  // A cell starting with = + - @ is run as a formula by Excel and Sheets.
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s
  return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}

export function toCsv(rows: unknown[][]): string {
  // Byte-order mark so Excel reads UTF-8 names (Giordano’s) correctly.
  return "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n"
}

const share = (n: number | null | undefined, d: number | null | undefined) =>
  d ? `${Math.round(((n ?? 0) / d) * 100)}%` : ""

export function questionsCsv(
  jobs: (JobRow & { location: string | null })[],
  prompts: { id: string; text: string }[],
  areas: { id: string; name: string }[],
): string {
  const rows: unknown[][] = [
    ["AI", "Question template", "Question asked", "Area", "Checked from", "Answers", "Answers naming the business", "Share", "Best position", "Most named instead"],
  ]
  for (const j of jobs.filter((x) => x.status === "complete")) {
    rows.push([
      PLATFORM_LABEL[j.platform] ?? j.platform,
      prompts.find((p) => p.id === j.prompt_id)?.text ?? "",
      j.keyword,
      areas.find((a) => a.id === j.area_id)?.name ?? "",
      j.location ?? "",
      j.runs_answered ?? 0,
      j.runs_named ?? 0,
      share(j.runs_named, j.runs_answered),
      j.best_rank ?? "",
      (j.result?.competitors ?? [])
        .slice(0, 3)
        .map((c) => c.name)
        .join("; "),
    ])
  }
  return toCsv(rows)
}

export function competitorsCsv(summary: ScanSummary): string {
  return toCsv([
    ["Rank", "Business", "Website", "Answers naming it", "Share of all answers"],
    ...summary.competitors.map((c, i) => [i + 1, c.name, c.domain ?? "", c.answers, `${Math.round(c.share * 100)}%`]),
  ])
}

export function sourcesCsv(summary: ScanSummary): string {
  return toCsv([
    ["Site", "Answers citing it", "Share of all answers"],
    ...summary.sources.map((s) => [s.domain, s.answers, `${Math.round(s.share * 100)}%`]),
  ])
}

export function csvFilename(business: string, date: string, kind: CsvKind): string {
  const slug = business
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
  return `${slug || "business"}-ai-visibility-${kind}-${date.slice(0, 10)}.csv`
}
