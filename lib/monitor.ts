// Weekly re-runs and alerts, handled by Local SEO Data monitors so there is
// nothing to schedule on the host: the monitor asks every question each week,
// sends alerts by email, Slack or webhook when the numbers move, and the
// tracker copies each finished week into its history when you open it.

import "server-only"
import { all, getSetting, now, one, run, setSetting } from "./db"
import { lsd } from "./lsd"
import { planFor } from "./scan"
import { localMatch, type JobResult, type Platform } from "./aggregate"
import type { Business } from "./businesses"

export interface WeeklyOptions {
  platforms: Platform[]
  samples: number
  email: boolean
  slack?: string
  webhook?: string
}

interface InputMap {
  keyword: string
  platform: string
  location: string | null
  prompt_id: string
  area_id: string | null
}

const MAX_INPUTS = 100

export async function weeklyOptions(businessId: string): Promise<WeeklyOptions | null> {
  const raw = await getSetting(`weekly:${businessId}`)
  return raw ? (JSON.parse(raw) as WeeklyOptions) : null
}

export async function enableWeekly(business: Business, opts: WeeklyOptions): Promise<void> {
  const jobs = (await planFor(business, opts.platforms)).slice(0, MAX_INPUTS)
  if (!jobs.length) throw new Error("Add at least one prompt first.")
  const map: InputMap[] = jobs.map((j) => ({
    keyword: j.keyword,
    platform: j.platform,
    location: j.location ?? null,
    prompt_id: j.prompt_id,
    area_id: j.area_id,
  }))
  const deliveries: Record<string, unknown>[] = []
  if (opts.email) deliveries.push({ type: "email", mode: "immediate" })
  if (opts.slack) deliveries.push({ type: "slack", url: opts.slack })
  if (opts.webhook) deliveries.push({ type: "webhook", url: opts.webhook })

  const body = {
    name: `AI visibility: ${business.name}`.slice(0, 200),
    params: { samples: opts.samples },
    inputs: jobs.map((j) => ({ keyword: j.keyword, platform: j.platform, ...(j.location && { location: j.location }) })),
    target: {
      name: business.name,
      ...(business.domain && { domain: business.domain }),
      ...(business.cid && { cid: business.cid }),
    },
    rules: [{ event: "ai_rate_changed" }, { event: "ai_competitor_new" }],
    deliveries,
  }

  if (business.monitor_id) {
    await lsd("PATCH", `/v1/monitors/${business.monitor_id}`, body)
  } else {
    const res = await lsd<{ id: string }>("POST", "/v1/monitors", {
      ...body,
      endpoint: "/v1/ai/sample",
      schedule: { every: "week", day: "mon", hour_utc: 12 },
      tags: ["local-ai-visibility-tracker"],
    })
    await run("UPDATE businesses SET monitor_id = ? WHERE id = ?", res.data.id, business.id)
  }
  await setSetting(`weekly:${business.id}`, JSON.stringify(opts))
  await setSetting(`monitor_inputs:${business.id}`, JSON.stringify(map))
}

export async function disableWeekly(business: Business): Promise<void> {
  if (business.monitor_id) {
    try {
      await lsd("DELETE", `/v1/monitors/${business.monitor_id}`)
    } catch {
      // Already gone on the account: nothing left to stop.
    }
  }
  await run("UPDATE businesses SET monitor_id = NULL WHERE id = ?", business.id)
  await run("DELETE FROM settings WHERE key = ?", `weekly:${business.id}`)
}

interface MonitorRun {
  id: string
  status: string
  credits_used: number | null
  completed_at: string | null
  started_at: string | null
}

interface Observation {
  input: { keyword?: string; platform?: string; location?: string } | null
  metrics: { kind?: string; samples_returned?: number; shortlist_rate?: number; mean_shortlist_rank?: number | null; top?: { name: string; shortlist_rate: number }[] } | null
}

/** Copies finished weekly runs into the business's scan history. */
export async function syncWeekly(business: Business): Promise<number> {
  if (!business.monitor_id) return 0
  let runs: MonitorRun[]
  try {
    runs = (await lsd<{ runs: MonitorRun[] }>("GET", `/v1/monitors/${business.monitor_id}/runs?limit=20`)).data.runs
  } catch {
    return 0
  }
  const map: InputMap[] = JSON.parse((await getSetting(`monitor_inputs:${business.id}`)) ?? "[]")
  const opts = await weeklyOptions(business.id)
  let imported = 0
  for (const r of runs) {
    if (r.status !== "complete" && r.status !== "partial") continue
    const scanId = `weekly_${r.id}`
    if (await one("SELECT id FROM scans WHERE id = ?", scanId)) continue
    let observations: Observation[]
    try {
      observations = (await lsd<{ observations: Observation[] }>("GET", `/v1/monitors/${business.monitor_id}/runs/${r.id}`)).data.observations
    } catch {
      continue
    }
    const at = r.completed_at ?? r.started_at ?? now()
    await run(
      "INSERT INTO scans (id, business_id, samples, platforms, status, credits, source, created_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      scanId,
      business.id,
      opts?.samples ?? 5,
      JSON.stringify(opts?.platforms ?? []),
      "complete",
      r.credits_used ?? 0,
      "weekly",
      at,
      at,
    )
    let i = 0
    for (const o of observations) {
      const m = o.metrics
      const inp = o.input
      if (!m || m.kind !== "ai_sample" || !inp) continue
      const ref = map.find(
        (x) => x.keyword === inp.keyword && x.platform === inp.platform && (x.location ?? undefined) === (inp.location ?? undefined),
      )
      if (!ref) continue
      const answered = m.samples_returned ?? 0
      const result: JobResult = {
        answered,
        named: Math.round((m.shortlist_rate ?? 0) * answered),
        best_rank: m.mean_shortlist_rank ? Math.round(m.mean_shortlist_rank) : null,
        competitors: (m.top ?? [])
          .filter((t) => !localMatch({ name: t.name }, { name: business.name }))
          .map((t) => ({ name: t.name, answers: Math.round(t.shortlist_rate * answered) })),
        sources: [],
        runs: [],
      }
      await run(
        "INSERT INTO scan_jobs (id, scan_id, prompt_id, area_id, platform, keyword, location, status, runs_answered, runs_named, best_rank, result, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'complete', ?, ?, ?, ?, ?)",
        `${scanId}_${i++}`,
        scanId,
        ref.prompt_id,
        ref.area_id,
        ref.platform,
        ref.keyword,
        ref.location,
        result.answered,
        result.named,
        result.best_rank,
        JSON.stringify(result),
        at,
      )
    }
    imported++
  }
  return imported
}

export async function weeklyCount(): Promise<number> {
  return (await all("SELECT id FROM businesses WHERE monitor_id IS NOT NULL")).length
}
