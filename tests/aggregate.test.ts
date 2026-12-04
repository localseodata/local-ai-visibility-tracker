import { test } from "node:test"
import assert from "node:assert/strict"
import {
  aiModeLocation,
  estimateCredits,
  localMatch,
  normalizeDomain,
  planJobs,
  summarizeSample,
  summarizeScan,
  type JobRow,
} from "../lib/aggregate.ts"
import { looksLikeKeyword, parseSuggested, rewriteKeyword, suggestions } from "../lib/prompts.ts"

const prompts = [
  { id: "p1", text: "Our AC died in {area}. Who can come today?" },
  { id: "p2", text: "Who is the best HVAC company near me?" },
]
const areas = [
  { id: "a1", name: "Hyde Park" },
  { id: "a2", name: "Seminole Heights" },
]

test("an {area} prompt is asked once per area on every platform", () => {
  const jobs = planJobs({ city: "Tampa, FL", prompts: [prompts[0]], areas, platforms: ["chat_gpt", "google_ai_mode"] })
  assert.equal(jobs.length, 4)
  assert.deepEqual(
    jobs.map((j) => [j.platform, j.keyword, j.location]),
    [
      ["chat_gpt", "Our AC died in Hyde Park. Who can come today?", undefined],
      ["chat_gpt", "Our AC died in Seminole Heights. Who can come today?", undefined],
      ["google_ai_mode", "Our AC died in Hyde Park. Who can come today?", "Hyde Park, FL"],
      ["google_ai_mode", "Our AC died in Seminole Heights. Who can come today?", "Seminole Heights, FL"],
    ],
  )
})

test("a prompt without {area} is asked once on ChatGPT, from every area on AI Mode", () => {
  const jobs = planJobs({ city: "Tampa, FL", prompts: [prompts[1]], areas, platforms: ["chat_gpt", "gemini", "google_ai_mode"] })
  assert.equal(jobs.filter((j) => j.platform === "chat_gpt").length, 1)
  assert.equal(jobs.filter((j) => j.platform === "gemini").length, 1)
  assert.equal(jobs.filter((j) => j.platform === "google_ai_mode").length, 2)
})

test("no areas falls back to the city", () => {
  const jobs = planJobs({ city: "Tampa, FL", prompts: [prompts[0]], areas: [], platforms: ["google_ai_mode"] })
  assert.equal(jobs[0].keyword, "Our AC died in Tampa, FL. Who can come today?")
  assert.equal(jobs[0].location, "Tampa, FL")
  assert.equal(jobs[0].area_id, null)
})

test("the spec's quick scan costs 90 credits plus one match per question", () => {
  // 3 areas × 3 samples × ChatGPT, Gemini, AI Mode, one {area} prompt.
  const jobs = planJobs({
    city: "Tampa, FL",
    prompts: [prompts[0]],
    areas: [...areas, { id: "a3", name: "Ybor City" }],
    platforms: ["chat_gpt", "gemini", "google_ai_mode"],
  })
  assert.equal(jobs.length, 9)
  assert.equal(estimateCredits(jobs, 3), 90 + 9)
})

test("AI Mode locations keep full names and add the state to bare towns", () => {
  assert.equal(aiModeLocation("Hyde Park, Tampa, FL", "Tampa, FL"), "Hyde Park, Tampa, FL")
  assert.equal(aiModeLocation("Tampa", "Tampa, FL"), "Tampa, FL")
  assert.equal(aiModeLocation("Hamburg", "Orchard Park, NY"), "Hamburg, NY")
  assert.equal(aiModeLocation("33606", "Tampa, FL"), "33606, FL")
  assert.equal(aiModeLocation("Hamburg", "Orchard Park"), "Hamburg")
})

test("local matching uses the domain, then the name", () => {
  assert.equal(normalizeDomain("https://www.Example.com/contact"), "example.com")
  assert.ok(localMatch({ name: "Something else", domain: "bayareaplumbing.com" }, { name: "Bay Area Plumbing", domain: "https://bayareaplumbing.com" }))
  assert.ok(localMatch({ name: "Bay Area Plumbing LLC" }, { name: "Bay Area Plumbing" }))
  assert.ok(localMatch({ name: "Bay Area Plumbing & Drain" }, { name: "Bay Area Plumbing" }))
  assert.ok(!localMatch({ name: "Gulf Coast Drain" }, { name: "Bay Area Plumbing" }))
  assert.ok(!localMatch({ name: "Plumbing" }, { name: "Bay Area Plumbing" }))
})

const runs = [
  {
    run: 1,
    ok: true,
    recommended_businesses: [
      { shortlist_rank: 1, name: "Rapid Rooter Tampa", citation: { domain: "rapidrooter.com" } },
      { shortlist_rank: 2, name: "Bay Area Plumbing", citation: { url: "https://bayareaplumbing.com/" } },
    ],
    sources: [{ domain: "yelp.com" }],
  },
  {
    run: 2,
    ok: true,
    recommended_businesses: [
      { shortlist_rank: 1, name: "Rapid Rooter Tampa" },
      { shortlist_rank: 2, name: "Gulf Coast Drain" },
    ],
    sources: [{ url: "https://www.yelp.com/biz/x" }, { domain: "bbb.org" }],
  },
  { run: 3, ok: false },
]

test("a sample sums to answered, named, competitors and sources", () => {
  const r = summarizeSample(runs, (_run, c) => c.name === "Bay Area Plumbing")
  assert.equal(r.answered, 2)
  assert.equal(r.named, 1)
  assert.equal(r.best_rank, 2)
  assert.deepEqual(
    r.competitors.map((c) => [c.name, c.answers]),
    [
      ["Rapid Rooter Tampa", 2],
      ["Gulf Coast Drain", 1],
    ],
  )
  assert.deepEqual(r.sources.find((s) => s.domain === "yelp.com")?.answers, 2)
  assert.ok(r.sources.some((s) => s.domain === "bayareaplumbing.com"))
})

test("a scan sums by platform, prompt and area", () => {
  const sample = summarizeSample(runs, (_run, c) => c.name === "Bay Area Plumbing")
  const rows: JobRow[] = [
    { prompt_id: "p1", area_id: "a1", platform: "google_ai_mode", keyword: "k", status: "complete", runs_answered: 2, runs_named: 1, best_rank: 2, result: sample },
    { prompt_id: "p1", area_id: "a2", platform: "google_ai_mode", keyword: "k", status: "complete", runs_answered: 2, runs_named: 2, best_rank: 1, result: sample },
    { prompt_id: "p1", area_id: null, platform: "chat_gpt", keyword: "k", status: "complete", runs_answered: 4, runs_named: 0, best_rank: null, result: sample },
    { prompt_id: "p1", area_id: null, platform: "gemini", keyword: "k", status: "failed", runs_answered: null, runs_named: null, best_rank: null, result: null },
  ]
  const s = summarizeScan(rows)
  assert.equal(s.overall.answered, 8)
  assert.equal(s.overall.named, 3)
  assert.equal(s.byPlatform.google_ai_mode.rate, 0.75)
  assert.equal(s.byPlatform.chat_gpt.rate, 0)
  assert.equal(s.byPlatform.gemini, undefined)
  assert.equal(s.byArea.a2.google_ai_mode.rate, 1)
  assert.equal(s.competitors[0].name, "Rapid Rooter Tampa")
  assert.equal(s.competitors[0].answers, 6)
})

test("keyword-style input gets a nudge; questions don't", () => {
  assert.ok(looksLikeKeyword("best plumber tampa"))
  assert.ok(looksLikeKeyword("emergency plumber"))
  assert.ok(!looksLikeKeyword("Our AC died in Hyde Park. Who can come today?"))
  assert.ok(!looksLikeKeyword("Who fixes water heaters?"))
  assert.equal(rewriteKeyword("best plumber near me"), "I need a plumber in {area}. Who would you recommend, and why?")
  assert.equal(rewriteKeyword("snow plow orchard park", "{area}", "Orchard Park, NY"), "I need a snow plow in {area}. Who would you recommend, and why?")
  assert.equal(rewriteKeyword("emergency electrician"), "I need an emergency electrician in {area}. Who would you recommend, and why?")
})

test("every category template is a conversational question with an area", () => {
  for (const s of suggestions("plumber", "Plumber")) {
    assert.ok(s.includes("{area}"), s)
    assert.ok(/\?$/.test(s), s)
  }
  assert.ok(suggestions("other", "Wedding photographer")[0].includes("wedding photographer"))
})

test("suggested questions are parsed from a numbered list", () => {
  const text = '1. "Our dog is limping in {area}. Who can see her today?"\n2) Who is a good vet?\nHere are some ideas:\n- Too short?'
  assert.deepEqual(parseSuggested(text), ["Our dog is limping in {area}. Who can see her today?", "Who is a good vet?"])
})
