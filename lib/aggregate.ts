// Pure scan logic: what to ask, what it costs, and what the answers add up
// to. No I/O here, so it is all covered by tests/aggregate.test.ts.

import { fillArea, hasArea } from "./prompts.ts"

export type Platform = "chat_gpt" | "gemini" | "google_ai_mode"

export const PER_SAMPLE: Record<Platform, number> = { chat_gpt: 4, gemini: 4, google_ai_mode: 2 }

export const PLATFORM_LABEL: Record<string, string> = {
  chat_gpt: "ChatGPT",
  gemini: "Gemini",
  google_ai_mode: "Google AI Mode",
}

export const ALL_PLATFORMS: Platform[] = ["chat_gpt", "gemini", "google_ai_mode"]

export interface PlannedJob {
  prompt_id: string
  area_id: string | null
  platform: Platform
  keyword: string
  location?: string
}

/**
 * Every (question, area, platform) a scan asks.
 *
 * Google AI Mode is a Google search, so it is run from each area. ChatGPT and
 * Gemini can't be run from a location, so they get one question per area only
 * when the prompt names the area with `{area}`; a prompt without it is asked
 * once there.
 */
export function planJobs(input: {
  city: string
  prompts: { id: string; text: string }[]
  areas: { id: string; name: string }[]
  platforms: Platform[]
}): PlannedJob[] {
  const areas: { id: string | null; name: string }[] = input.areas.length
    ? input.areas
    : [{ id: null, name: input.city }]
  const jobs: PlannedJob[] = []
  for (const p of input.prompts) {
    for (const platform of input.platforms) {
      if (platform === "google_ai_mode") {
        for (const a of areas) {
          jobs.push({
            prompt_id: p.id,
            area_id: a.id,
            platform,
            keyword: fillArea(p.text, a.name),
            location: aiModeLocation(a.name, input.city),
          })
        }
      } else if (hasArea(p.text)) {
        for (const a of areas) {
          jobs.push({ prompt_id: p.id, area_id: a.id, platform, keyword: fillArea(p.text, a.name) })
        }
      } else {
        jobs.push({ prompt_id: p.id, area_id: null, platform, keyword: p.text })
      }
    }
  }
  return jobs
}

/**
 * Where an AI Mode question is run from. An area typed in full ("Hyde Park,
 * Tampa, FL") is used as is; a bare town or ZIP gets the business's state, so
 * "Hamburg" next to "Orchard Park, NY" becomes "Hamburg, NY", not a place
 * inside Orchard Park.
 */
export function aiModeLocation(area: string, city: string): string {
  const a = area.trim()
  if (a.includes(",") || !city.includes(",")) return a
  const parts = city.split(",").map((x) => x.trim())
  if (a.toLowerCase() === parts[0].toLowerCase()) return city
  return `${a}, ${parts.slice(1).join(", ")}`
}

export function estimateCredits(jobs: Pick<PlannedJob, "platform">[], samples: number, matching = true): number {
  const sampling = jobs.reduce((sum, j) => sum + PER_SAMPLE[j.platform] * samples, 0)
  // One match per question decides whether the business named is this one.
  // Weekly re-runs match on the account's side, so they pass matching=false.
  return sampling + (matching ? jobs.length : 0)
}

// ─── Matching ────────────────────────────────────────────────────────────────

export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’`]/g, "")
    .replace(/\b(llc|inc|co|corp|company|ltd|pllc|pc|the)\b\.?/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

export function normalizeDomain(d: string | undefined | null): string {
  if (!d) return ""
  return d
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split(/[/?#]/)[0]
}

/** Fallback when the match endpoint can't be reached: name or domain. */
export function localMatch(
  candidate: { name?: string; domain?: string; website?: string },
  target: { name: string; domain?: string | null },
): boolean {
  const td = normalizeDomain(target.domain)
  const cd = normalizeDomain(candidate.domain || candidate.website)
  if (td && cd && td === cd) return true
  const a = normalizeName(candidate.name ?? "")
  const b = normalizeName(target.name)
  if (!a || !b) return false
  return a === b || (b.length >= 6 && (a.startsWith(b + " ") || a.includes(" " + b + " ")))
}

// ─── One question's answers ──────────────────────────────────────────────────

export interface RunOutcome {
  run: number
  named: boolean
  rank: number | null
  /** The businesses the answer recommended, in order. */
  names: string[]
  excerpt?: string
}

export interface JobResult {
  answered: number
  named: number
  best_rank: number | null
  /** Recommended businesses other than this one, with how many answers named each. */
  competitors: { name: string; domain?: string; answers: number }[]
  /** Domains the answers cited, with how many answers cited each. */
  sources: { domain: string; answers: number }[]
  runs: RunOutcome[]
}

interface SampleRunLike {
  run: number
  ok: boolean
  recommended_businesses?: { shortlist_rank?: number; name: string; citation?: { url?: string; domain?: string } }[]
  sources?: { domain?: string; url?: string }[]
  response_text?: string
}

/**
 * Sums up one sampled question. `isTarget(run, candidate)` says whether a
 * recommended business is the one tracked (from the match endpoint, or the
 * local fallback).
 */
export function summarizeSample(
  runs: SampleRunLike[],
  isTarget: (run: number, c: { name: string; rank: number; domain?: string }) => boolean,
): JobResult {
  const ok = runs.filter((r) => r.ok)
  const competitors = new Map<string, { name: string; domain?: string; answers: number }>()
  const sources = new Map<string, number>()
  const outcomes: RunOutcome[] = []

  for (const r of ok) {
    const recs = r.recommended_businesses ?? []
    let rank: number | null = null
    const seen = new Set<string>()
    recs.forEach((b, i) => {
      const position = b.shortlist_rank ?? i + 1
      const domain = normalizeDomain(b.citation?.domain || b.citation?.url) || undefined
      if (isTarget(r.run, { name: b.name, rank: position, domain })) {
        if (rank === null || position < rank) rank = position
        return
      }
      const key = normalizeName(b.name)
      if (!key || seen.has(key)) return
      seen.add(key)
      const prev = competitors.get(key)
      if (prev) {
        prev.answers += 1
        prev.domain ??= domain
      } else competitors.set(key, { name: b.name, domain, answers: 1 })
    })

    const cited = new Set<string>()
    for (const b of recs) {
      const d = normalizeDomain(b.citation?.domain || b.citation?.url)
      if (d) cited.add(d)
    }
    for (const s of r.sources ?? []) {
      const d = normalizeDomain(s.domain || s.url)
      if (d) cited.add(d)
    }
    for (const d of cited) sources.set(d, (sources.get(d) ?? 0) + 1)

    outcomes.push({
      run: r.run,
      named: rank !== null,
      rank,
      names: recs.map((b) => b.name),
      excerpt: r.response_text?.slice(0, 600),
    })
  }

  const ranks = outcomes.map((o) => o.rank).filter((x): x is number => x !== null)
  return {
    answered: ok.length,
    named: outcomes.filter((o) => o.named).length,
    best_rank: ranks.length ? Math.min(...ranks) : null,
    competitors: [...competitors.values()].sort((a, b) => b.answers - a.answers).slice(0, 25),
    sources: [...sources.entries()]
      .map(([domain, answers]) => ({ domain, answers }))
      .sort((a, b) => b.answers - a.answers)
      .slice(0, 25),
    runs: outcomes,
  }
}

// ─── A whole scan ────────────────────────────────────────────────────────────

export interface JobRow {
  prompt_id: string
  area_id: string | null
  platform: string
  keyword: string
  status: string
  runs_answered: number | null
  runs_named: number | null
  best_rank: number | null
  result: JobResult | null
}

export interface Rate {
  answered: number
  named: number
  rate: number | null
}

function rateOf(rows: JobRow[]): Rate {
  const answered = rows.reduce((s, r) => s + (r.runs_answered ?? 0), 0)
  const named = rows.reduce((s, r) => s + (r.runs_named ?? 0), 0)
  return { answered, named, rate: answered ? named / answered : null }
}

function groupBy<T>(xs: T[], key: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>()
  for (const x of xs) {
    const k = key(x)
    m.set(k, [...(m.get(k) ?? []), x])
  }
  return m
}

export interface ScanSummary {
  overall: Rate
  byPlatform: Record<string, Rate>
  /** prompt_id → platform → rate */
  byPrompt: Record<string, Record<string, Rate>>
  /** area_id → platform → rate (only jobs tied to an area) */
  byArea: Record<string, Record<string, Rate>>
  competitors: { name: string; domain?: string; answers: number; share: number }[]
  sources: { domain: string; answers: number; share: number }[]
}

export function summarizeScan(rows: JobRow[]): ScanSummary {
  const done = rows.filter((r) => r.status === "complete")
  const overall = rateOf(done)

  const byPlatform: ScanSummary["byPlatform"] = {}
  for (const [p, xs] of groupBy(done, (r) => r.platform)) byPlatform[p] = rateOf(xs)

  const byPrompt: ScanSummary["byPrompt"] = {}
  for (const [id, xs] of groupBy(done, (r) => r.prompt_id)) {
    byPrompt[id] = {}
    for (const [p, ys] of groupBy(xs, (r) => r.platform)) byPrompt[id][p] = rateOf(ys)
  }

  const byArea: ScanSummary["byArea"] = {}
  for (const [id, xs] of groupBy(
    done.filter((r) => r.area_id),
    (r) => r.area_id as string,
  )) {
    byArea[id] = {}
    for (const [p, ys] of groupBy(xs, (r) => r.platform)) byArea[id][p] = rateOf(ys)
  }

  const comp = new Map<string, { name: string; domain?: string; answers: number }>()
  const src = new Map<string, number>()
  for (const r of done) {
    for (const c of r.result?.competitors ?? []) {
      const k = normalizeName(c.name)
      const prev = comp.get(k)
      if (prev) {
        prev.answers += c.answers
        prev.domain ??= c.domain
      } else comp.set(k, { ...c })
    }
    for (const s of r.result?.sources ?? []) src.set(s.domain, (src.get(s.domain) ?? 0) + s.answers)
  }
  const total = overall.answered || 1
  return {
    overall,
    byPlatform,
    byPrompt,
    byArea,
    competitors: [...comp.values()]
      .sort((a, b) => b.answers - a.answers)
      .slice(0, 20)
      .map((c) => ({ ...c, share: c.answers / total })),
    sources: [...src.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([domain, answers]) => ({ domain, answers, share: answers / total })),
  }
}

export function pct(rate: number | null | undefined): string {
  return rate === null || rate === undefined ? "–" : `${Math.round(rate * 100)}%`
}
