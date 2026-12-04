// The Local SEO Data API client: plain fetch, one key from LSD_API_KEY.

import "server-only"

const BASE = process.env.LSD_API_BASE || "https://api.localseodata.com"

export class LsdError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message)
  }
}

export function apiKey(): string | undefined {
  return process.env.LSD_API_KEY?.trim() || undefined
}

interface Envelope<T> {
  status: string
  credits_used?: number
  credits_remaining?: number
  data: T
  error?: { code?: string; message?: string }
}

export async function lsd<T>(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
): Promise<Envelope<T>> {
  const key = apiKey()
  if (!key) throw new LsdError("LSD_API_KEY is not set.", 401, "missing_key")
  const res = await fetch(BASE + path, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "User-Agent": "local-ai-visibility-tracker",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  })
  const text = await res.text()
  let json: Envelope<T> | undefined
  try {
    json = JSON.parse(text) as Envelope<T>
  } catch {
    // Not JSON: reported below.
  }
  if (!res.ok || !json || json.status === "error") {
    const err = json?.error
    throw new LsdError(err?.message || `Local SEO Data returned ${res.status}`, res.status, err?.code)
  }
  return json
}

// ─── Typed calls ────────────────────────────────────────────────────────────

export type Platform = "chat_gpt" | "gemini" | "google_ai_mode"

export const PLATFORMS: { id: Platform; label: string; perSample: number }[] = [
  { id: "chat_gpt", label: "ChatGPT", perSample: 4 },
  { id: "gemini", label: "Gemini", perSample: 4 },
  { id: "google_ai_mode", label: "Google AI Mode", perSample: 2 },
]

export function platformLabel(p: string): string {
  return PLATFORMS.find((x) => x.id === p)?.label ?? p
}

export interface SampleSubmit {
  job_id: string
  status: string
  credits_charged?: number
}

export async function submitSample(params: {
  keyword: string
  platform: Platform
  samples: number
  location?: string
  /** Our job row's id: a retried submit returns the same job, never a second bill. */
  idempotency_key: string
}) {
  return lsd<SampleSubmit>("POST", "/v1/ai/sample", params)
}

export interface RecommendedBusiness {
  shortlist_rank?: number
  name: string
  mention?: string
  citation?: { url?: string; domain?: string }
}

export interface SampleRun {
  run: number
  ok: boolean
  outcome?: string
  shortlist_read?: boolean
  recommended_businesses?: RecommendedBusiness[]
  businesses?: { rank?: number; name?: string; domain?: string; website?: string }[]
  sources?: { url?: string; domain?: string; title?: string }[]
  response_text?: string
}

export interface SampleBusiness {
  name: string
  domain?: string
  appearances: number
  appearance_rate: number
  shortlist_appearances: number
  shortlist_rate: number
  mean_shortlist_rank?: number | null
  cited_domains?: { runs: number; domain: string }[]
}

export interface SampleResult {
  job_id: string
  status: "pending" | "processing" | "complete" | "failed" | string
  error?: string
  keyword?: string
  platform?: string
  samples_requested?: number
  samples_returned?: number
  credits_charged?: number
  businesses?: SampleBusiness[]
  runs?: SampleRun[]
}

export async function sampleStatus(jobId: string) {
  return lsd<SampleResult>("GET", `/v1/ai/sample/status/${encodeURIComponent(jobId)}`)
}

export interface MatchRun {
  run: number
  matched: boolean
  rank?: number | null
}

export interface MatchResult {
  target: { business_name: string; cid?: string; domain?: string; website?: string; phone?: string }
  runs_checked: number
  appearances: number
  best_rank: number | null
  runs: MatchRun[]
}

export async function matchRuns(body: {
  target: Record<string, string | undefined>
  runs: { run: number; businesses: Record<string, unknown>[] }[]
  resolve?: boolean
}) {
  return lsd<MatchResult>("POST", "/v1/ai/match", body)
}

export async function llmResponse(prompt: string) {
  return lsd<{ response_text: string }>("POST", "/v1/ai/llm-response", { prompt, platform: "chat_gpt" })
}

export async function balance(): Promise<number | null> {
  try {
    const res = await lsd<unknown>("GET", "/v1/account/balance")
    return typeof res.credits_remaining === "number" ? res.credits_remaining : null
  } catch {
    return null
  }
}

export async function locationSearch(q: string) {
  return lsd<{ locations: { name: string; type: string }[] }>(
    "GET",
    `/v1/locations/search?q=${encodeURIComponent(q)}&limit=5`,
  )
}
