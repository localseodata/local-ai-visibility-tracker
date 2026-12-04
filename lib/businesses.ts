import "server-only"
import { all, newId, now, one, run } from "./db"
import { normalizeDomain } from "./aggregate"

export interface Business {
  id: string
  name: string
  city: string
  category: string
  website: string | null
  domain: string | null
  phone: string | null
  cid: string | null
  monitor_id: string | null
  report_token: string
  created_at: string
}

export async function listBusinesses(): Promise<Business[]> {
  return all<Business>("SELECT * FROM businesses ORDER BY created_at DESC")
}

export async function getBusiness(id: string): Promise<Business | undefined> {
  return one<Business>("SELECT * FROM businesses WHERE id = ?", id)
}

export async function businessByReportToken(token: string): Promise<Business | undefined> {
  return one<Business>("SELECT * FROM businesses WHERE report_token = ?", token)
}

export async function createBusiness(input: {
  name: string
  city: string
  category: string
  website?: string
}): Promise<string> {
  const id = newId("biz")
  const website = input.website?.trim() || null
  await run(
    "INSERT INTO businesses (id, name, city, category, website, domain, report_token, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    id,
    input.name.trim(),
    input.city.trim(),
    input.category,
    website,
    website ? normalizeDomain(website) : null,
    newId("r").slice(2) + newId("r").slice(2),
    now(),
  )
  return id
}

export async function deleteBusiness(id: string): Promise<void> {
  const scans = await all<{ id: string }>("SELECT id FROM scans WHERE business_id = ?", id)
  for (const s of scans) await run("DELETE FROM scan_jobs WHERE scan_id = ?", s.id)
  await run("DELETE FROM scans WHERE business_id = ?", id)
  await run("DELETE FROM prompts WHERE business_id = ?", id)
  await run("DELETE FROM areas WHERE business_id = ?", id)
  await run("DELETE FROM businesses WHERE id = ?", id)
}

export async function promptsFor(id: string) {
  return all<{ id: string; text: string }>("SELECT id, text FROM prompts WHERE business_id = ? ORDER BY created_at", id)
}

export async function areasFor(id: string) {
  return all<{ id: string; name: string }>("SELECT id, name FROM areas WHERE business_id = ? ORDER BY created_at", id)
}

export interface ScanRow {
  id: string
  business_id: string
  samples: number
  platforms: string
  status: string
  credits: number
  source: string
  created_at: string
  completed_at: string | null
}

export async function scansFor(id: string): Promise<ScanRow[]> {
  return all<ScanRow>("SELECT * FROM scans WHERE business_id = ? ORDER BY created_at DESC", id)
}

/** Categories are stored as "id|label", e.g. "plumber|Plumber". */
export function categoryOf(b: Pick<Business, "category">): { id: string; label: string } {
  const [id, label] = b.category.includes("|") ? b.category.split("|") : ["other", b.category]
  return { id, label: label || id }
}
