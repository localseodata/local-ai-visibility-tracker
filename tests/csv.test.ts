import { test } from "node:test"
import assert from "node:assert/strict"
import { cell, competitorsCsv, csvFilename, questionsCsv, toCsv } from "../lib/csv.ts"

test("cell quotes commas, quotes and newlines", () => {
  assert.equal(cell("plain"), "plain")
  assert.equal(cell("a, b"), '"a, b"')
  assert.equal(cell('say "hi"'), '"say ""hi"""')
  assert.equal(cell("two\nlines"), '"two\nlines"')
  assert.equal(cell(null), "")
  assert.equal(cell(42), "42")
})

test("cell guards against formula injection", () => {
  assert.equal(cell("=HYPERLINK(1)"), "'=HYPERLINK(1)")
  assert.equal(cell("+1"), "'+1")
  assert.equal(cell("@x"), "'@x")
  assert.equal(cell("-2,3"), "\"'-2,3\"")
})

test("toCsv adds a BOM and CRLF line ends", () => {
  const out = toCsv([["a", "b"], [1, 2]])
  assert.ok(out.startsWith("﻿"))
  assert.equal(out.slice(1), "a,b\r\n1,2\r\n")
})

test("questionsCsv has one row per finished question", () => {
  const jobs = [
    {
      prompt_id: "p1",
      area_id: "a1",
      platform: "chat_gpt",
      keyword: "best pizza in Hamburg",
      location: null,
      status: "complete",
      runs_answered: 4,
      runs_named: 1,
      best_rank: 2,
      result: { runs: [], competitors: [{ name: "Joe's", answers: 3 }, { name: "Mia's", answers: 2 }], sources: [] },
    },
    { prompt_id: "p1", area_id: "a1", platform: "gemini", keyword: "x", location: null, status: "failed", runs_answered: null, runs_named: null, best_rank: null, result: null },
  ]
  const csv = questionsCsv(jobs as never, [{ id: "p1", text: "best pizza in {area}" }], [{ id: "a1", name: "Hamburg" }])
  const lines = csv.trim().split("\r\n")
  assert.equal(lines.length, 2)
  assert.equal(lines[1], "ChatGPT,best pizza in {area},best pizza in Hamburg,Hamburg,,4,1,25%,2,Joe's; Mia's")
})

test("competitorsCsv ranks and shows share", () => {
  const csv = competitorsCsv({ competitors: [{ name: "Joe's", domain: "joes.com", answers: 6, share: 0.5 }], sources: [] } as never)
  assert.equal(csv.trim().split("\r\n")[1], "1,Joe's,joes.com,6,50%")
})

test("csvFilename slugs the business and date", () => {
  assert.equal(csvFilename("Giordano’s Pizza & Co.", "2026-12-05T10:00:00Z", "competitors"), "giordano-s-pizza-co-ai-visibility-competitors-2026-12-05.csv")
})
