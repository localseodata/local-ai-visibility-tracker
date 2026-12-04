// Running a scan: submit each question as a sample job, collect the answers,
// decide which recommendations are this business, and store the sums.
//
// Nothing here waits in the background. The scan page calls advanceScan()
// every few seconds, and each call submits a few queued jobs and checks the
// running ones, so it works the same on a serverless host as in Docker.

import "server-only"
import { all, newId, now, one, run } from "./db"
import { LsdError, matchRuns, sampleStatus, submitSample, type SampleResult } from "./lsd"
import {
  estimateCredits,
  localMatch,
  planJobs,
  summarizeSample,
  type JobResult,
  type JobRow,
  type Platform,
} from "./aggregate"
import type { Business } from "./businesses"

const SUBMIT_PER_STEP = 8
const CHECK_PER_STEP = 12

export async function planFor(business: Business, platforms: Platform[]) {
  const prompts = await all<{ id: string; text: string }>(
    "SELECT id, text FROM prompts WHERE business_id = ? ORDER BY created_at",
    business.id,
  )
  const areas = await all<{ id: string; name: string }>(
    "SELECT id, name FROM areas WHERE business_id = ? ORDER BY created_at",
    business.id,
  )
  return planJobs({ city: business.city, prompts, areas, platforms })
}

export async function createScan(business: Business, platforms: Platform[], samples: number): Promise<string> {
  const jobs = await planFor(business, platforms)
  if (!jobs.length) throw new Error("Add at least one prompt first.")
  const scanId = newId("scan")
  const created = now()
  await run(
    "INSERT INTO scans (id, business_id, samples, platforms, status, credits, source, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    scanId,
    business.id,
    samples,
    JSON.stringify(platforms),
    "running",
    estimateCredits(jobs, samples),
    "manual",
    created,
  )
  for (const j of jobs) {
    await run(
      "INSERT INTO scan_jobs (id, scan_id, prompt_id, area_id, platform, keyword, location, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      newId("job"),
      scanId,
      j.prompt_id,
      j.area_id,
      j.platform,
      j.keyword,
      j.location ?? null,
      "queued",
      created,
    )
  }
  return scanId
}

interface StoredJob {
  id: string
  platform: Platform
  keyword: string
  location: string | null
  job_id: string | null
  status: string
}

export async function advanceScan(scanId: string, business: Business): Promise<{ done: number; total: number; status: string }> {
  const scan = await one<{ samples: number; status: string }>("SELECT samples, status FROM scans WHERE id = ?", scanId)
  if (!scan) throw new Error("Scan not found")

  if (scan.status === "running") {
    const queued = await all<StoredJob>(
      "SELECT * FROM scan_jobs WHERE scan_id = ? AND status = 'queued' ORDER BY created_at LIMIT ?",
      scanId,
      SUBMIT_PER_STEP,
    )
    await Promise.all(queued.map((j) => submit(j, scan.samples)))

    const running = await all<StoredJob>(
      "SELECT * FROM scan_jobs WHERE scan_id = ? AND status = 'running' LIMIT ?",
      scanId,
      CHECK_PER_STEP,
    )
    await Promise.all(running.map((j) => collect(j, business)))
  }

  const counts = await all<{ status: string; n: number | string }>(
    "SELECT status, COUNT(*) AS n FROM scan_jobs WHERE scan_id = ? GROUP BY status",
    scanId,
  )
  const n = (s: string) => Number(counts.find((c) => c.status === s)?.n ?? 0)
  const total = counts.reduce((s, c) => s + Number(c.n), 0)
  const done = n("complete") + n("failed")
  let status = scan.status
  if (status === "running" && done === total) {
    status = n("complete") === 0 ? "failed" : "complete"
    await run("UPDATE scans SET status = ?, completed_at = ? WHERE id = ?", status, now(), scanId)
  }
  return { done, total, status }
}

async function submit(j: StoredJob, samples: number) {
  try {
    const res = await submitSample({
      keyword: j.keyword,
      platform: j.platform,
      samples,
      ...(j.location && { location: j.location }),
      idempotency_key: j.id,
    })
    await run("UPDATE scan_jobs SET job_id = ?, status = 'running' WHERE id = ?", res.data.job_id, j.id)
  } catch (err) {
    // Out of credits or a bad request won't fix itself; a network blip will.
    if (err instanceof LsdError && err.status >= 400 && err.status < 500) {
      await run("UPDATE scan_jobs SET status = 'failed', error = ? WHERE id = ?", err.message, j.id)
    }
  }
}

async function collect(j: StoredJob, business: Business) {
  if (!j.job_id) return
  let data: SampleResult
  try {
    data = (await sampleStatus(j.job_id)).data
  } catch {
    return // try again on the next step
  }
  if (data.status === "failed") {
    await run("UPDATE scan_jobs SET status = 'failed', error = ? WHERE id = ?", data.error ?? "The sample failed.", j.id)
    return
  }
  if (data.status !== "complete") return

  const result = await score(data, business)
  await run(
    "UPDATE scan_jobs SET status = 'complete', runs_answered = ?, runs_named = ?, best_rank = ?, result = ? WHERE id = ?",
    result.answered,
    result.named,
    result.best_rank,
    JSON.stringify(result),
    j.id,
  )
}

/** Which recommendations are this business, per answer. */
async function score(data: SampleResult, business: Business): Promise<JobResult> {
  const runs = (data.runs ?? []).filter((r) => r.ok)
  const matched = new Map<number, number | null>() // run → matched shortlist rank
  let usedEndpoint = false
  const withBusinesses = runs.filter((r) => (r.recommended_businesses ?? []).length > 0)
  if (withBusinesses.length) {
    try {
      const res = await matchRuns({
        target: {
          business_name: business.name,
          location: business.city,
          ...(business.cid && { cid: business.cid }),
          ...(business.domain && { domain: business.domain }),
          ...(business.website && { website: business.website }),
          ...(business.phone && { phone: business.phone }),
        },
        runs: withBusinesses.map((r) => ({
          run: r.run,
          businesses: (r.recommended_businesses ?? []).map((b, i) => ({
            rank: b.shortlist_rank ?? i + 1,
            name: b.name,
            ...(b.citation?.domain && { domain: b.citation.domain }),
            ...(b.citation?.url && { website: b.citation.url }),
          })),
        })),
        // Look the profile up once; after that the stored identifiers are enough.
        resolve: !business.cid,
      })
      usedEndpoint = true
      for (const r of res.data.runs) if (r.matched) matched.set(r.run, r.rank ?? null)
      const t = res.data.target
      if (!business.cid && t?.cid) {
        await run(
          "UPDATE businesses SET cid = ?, phone = COALESCE(phone, ?), website = COALESCE(website, ?) WHERE id = ?",
          t.cid,
          t.phone || null,
          t.website || null,
          business.id,
        )
        business.cid = t.cid
      }
    } catch {
      // Fall back to matching on name and domain below.
    }
  }

  return summarizeSample(runs, (run, c) =>
    usedEndpoint
      ? matched.has(run) &&
        (matched.get(run) === c.rank ||
          (matched.get(run) === null && localMatch(c, { name: business.name, domain: business.domain })))
      : localMatch(c, { name: business.name, domain: business.domain }),
  )
}

export async function scanJobs(scanId: string): Promise<(JobRow & { id: string; location: string | null; error: string | null })[]> {
  const rows = await all<Record<string, unknown>>("SELECT * FROM scan_jobs WHERE scan_id = ? ORDER BY created_at", scanId)
  return rows.map((r) => ({
    id: r.id as string,
    prompt_id: r.prompt_id as string,
    area_id: (r.area_id as string) ?? null,
    platform: r.platform as string,
    keyword: r.keyword as string,
    location: (r.location as string) ?? null,
    status: r.status as string,
    error: (r.error as string) ?? null,
    runs_answered: r.runs_answered === null ? null : Number(r.runs_answered),
    runs_named: r.runs_named === null ? null : Number(r.runs_named),
    best_rank: r.best_rank === null ? null : Number(r.best_rank),
    result: r.result ? (JSON.parse(r.result as string) as JobResult) : null,
  }))
}
