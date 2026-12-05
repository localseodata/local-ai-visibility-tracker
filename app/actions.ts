"use server"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { requireAuth, signIn, signOut } from "@/lib/auth"
import { newId, now, run, setSetting } from "@/lib/db"
import { categoryOf, createBusiness, deleteBusiness, getBusiness } from "@/lib/businesses"
import { createScan, planFor } from "@/lib/scan"
import { disableWeekly, enableWeekly, weeklyOptions } from "@/lib/monitor"
import { balance, llmResponse, LsdError } from "@/lib/lsd"
import { categoryById, parseSuggested, suggestMorePrompt } from "@/lib/prompts"
import { estimateCredits, normalizeDomain, type Platform } from "@/lib/aggregate"

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim()

export async function loginAction(_: unknown, form: FormData) {
  if (await signIn(str(form, "key"))) redirect("/")
  return { error: "That isn't the key this tracker runs on." }
}

export async function logoutAction() {
  await signOut()
  redirect("/login")
}

export async function createBusinessAction(_: unknown, form: FormData) {
  await requireAuth()
  const name = str(form, "name")
  const city = str(form, "city")
  const categoryId = str(form, "category")
  const custom = str(form, "category_other")
  if (!name || !city) return { error: "Add the business name and the city it serves." }
  const category = categoryId === "other" ? custom || "local business" : categoryById(categoryId).label
  const id = await createBusiness({ name, city, category: `${categoryId}|${category}`, website: str(form, "website") })
  redirect(`/businesses/${id}?new=1`)
}

export async function deleteBusinessAction(form: FormData) {
  await requireAuth()
  const b = await getBusiness(str(form, "id"))
  if (b) {
    await disableWeekly(b)
    await deleteBusiness(b.id)
  }
  redirect("/")
}

export async function addPromptAction(form: FormData) {
  await requireAuth()
  const businessId = str(form, "business_id")
  const texts = form.getAll("text").map((t) => String(t).trim()).filter(Boolean)
  for (const text of texts.slice(0, 10)) {
    await run("INSERT INTO prompts (id, business_id, text, created_at) VALUES (?, ?, ?, ?)", newId("p"), businessId, text.slice(0, 480), now())
  }
  revalidatePath(`/businesses/${businessId}`)
}

export async function deletePromptAction(form: FormData) {
  await requireAuth()
  await run("DELETE FROM prompts WHERE id = ? AND business_id = ?", str(form, "id"), str(form, "business_id"))
  revalidatePath(`/businesses/${str(form, "business_id")}`)
}

export async function addAreaAction(form: FormData) {
  await requireAuth()
  const businessId = str(form, "business_id")
  const names = str(form, "names")
    .split(/[\n;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
  for (const name of names.slice(0, 25)) {
    await run("INSERT INTO areas (id, business_id, name, created_at) VALUES (?, ?, ?, ?)", newId("a"), businessId, name.slice(0, 120), now())
  }
  revalidatePath(`/businesses/${businessId}`)
}

export async function deleteAreaAction(form: FormData) {
  await requireAuth()
  await run("DELETE FROM areas WHERE id = ? AND business_id = ?", str(form, "id"), str(form, "business_id"))
  revalidatePath(`/businesses/${str(form, "business_id")}`)
}

function platformsFrom(form: FormData): Platform[] {
  const ok: Platform[] = ["chat_gpt", "gemini", "google_ai_mode"]
  return form.getAll("platform").map(String).filter((p): p is Platform => ok.includes(p as Platform))
}

export async function startScanAction(_: unknown, form: FormData) {
  await requireAuth()
  const b = await getBusiness(str(form, "business_id"))
  if (!b) return { error: "Business not found." }
  const platforms = platformsFrom(form)
  if (!platforms.length) return { error: "Pick at least one AI." }
  const samples = Math.min(25, Math.max(2, Number(str(form, "samples")) || 5))
  // Stop up front rather than let questions fail one by one mid-scan.
  const needed = estimateCredits(await planFor(b, platforms), samples)
  const have = await balance()
  if (have !== null && have < needed) {
    return {
      error: `This scan needs about ${needed.toLocaleString()} credits and your key has ${have.toLocaleString()}. Top up, or ask each question fewer times, pick fewer AIs or remove an area.`,
      topUp: true,
    }
  }
  let scanId: string
  try {
    scanId = await createScan(b, platforms, samples)
  } catch (err) {
    return { error: (err as Error).message }
  }
  redirect(`/scans/${scanId}`)
}

export async function updateBusinessAction(_: unknown, form: FormData) {
  await requireAuth()
  const b = await getBusiness(str(form, "id"))
  if (!b) return { error: "Business not found." }
  const name = str(form, "name")
  const city = str(form, "city")
  if (!name || !city) return { error: "The business needs a name and a city." }
  const website = str(form, "website") || null
  const categoryId = str(form, "category")
  const label = categoryId === "other" ? str(form, "category_other") || categoryOf(b).label : categoryById(categoryId).label
  // A new name, city or website can point at a different listing, so the
  // looked-up profile is dropped and found again on the next scan.
  const identityChanged = name !== b.name || city !== b.city || website !== b.website
  await run(
    "UPDATE businesses SET name = ?, city = ?, website = ?, domain = ?, category = ?, cid = ? WHERE id = ?",
    name,
    city,
    website,
    website ? normalizeDomain(website) : null,
    `${categoryId}|${label}`,
    identityChanged ? null : b.cid,
    b.id,
  )
  // Keep the weekly monitor asking about the business as it is now.
  const weekly = b.monitor_id ? await weeklyOptions(b.id) : null
  const fresh = await getBusiness(b.id)
  if (weekly && fresh) {
    try {
      await enableWeekly(fresh, weekly)
    } catch {
      return { error: "Saved, but the weekly re-runs couldn't be updated. Save them again below." }
    }
  }
  revalidatePath(`/businesses/${b.id}`)
  return { ok: "Saved." }
}

export async function suggestMoreAction(businessId: string): Promise<{ prompts?: string[]; error?: string }> {
  await requireAuth()
  const b = await getBusiness(businessId)
  if (!b) return { error: "Business not found." }
  try {
    const res = await llmResponse(suggestMorePrompt({ category: categoryOf(b).label, city: b.city, name: b.name }))
    const prompts = parseSuggested(res.data.response_text)
    return prompts.length ? { prompts } : { error: "No questions came back. Try again." }
  } catch (err) {
    return { error: err instanceof LsdError ? err.message : "Couldn't reach Local SEO Data." }
  }
}

export async function weeklyAction(_: unknown, form: FormData) {
  await requireAuth()
  const b = await getBusiness(str(form, "business_id"))
  if (!b) return { error: "Business not found." }
  if (str(form, "intent") === "off") {
    await disableWeekly(b)
    revalidatePath(`/businesses/${b.id}`)
    return { ok: "Weekly re-runs are off." }
  }
  const platforms = platformsFrom(form)
  if (!platforms.length) return { error: "Pick at least one AI." }
  try {
    await enableWeekly(b, {
      platforms,
      samples: Math.min(25, Math.max(2, Number(str(form, "samples")) || 5)),
      email: form.get("email") === "on",
      slack: str(form, "slack") || undefined,
      webhook: str(form, "webhook") || undefined,
    })
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Couldn't save." }
  }
  revalidatePath(`/businesses/${b.id}`)
  return { ok: "Saved. It runs every Monday." }
}

export async function brandingAction(_: unknown, form: FormData) {
  await requireAuth()
  await setSetting("brand_name", str(form, "brand_name").slice(0, 80))
  await setSetting("brand_logo", str(form, "brand_logo").slice(0, 500))
  const color = str(form, "brand_color")
  await setSetting("brand_color", /^#[0-9a-f]{6}$/i.test(color) ? color : "#2563eb")
  revalidatePath("/", "layout")
  return { ok: "Saved." }
}
