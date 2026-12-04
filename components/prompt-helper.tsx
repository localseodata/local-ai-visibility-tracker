"use client"

// The add-prompt box: ready-made questions for the category, a nudge when
// the input reads like a keyword, and "Suggest more" for questions written
// for this exact business.

import { useState, useTransition } from "react"
import { addPromptAction, suggestMoreAction } from "@/app/actions"
import { looksLikeKeyword, rewriteKeyword } from "@/lib/prompts"

export function PromptHelper({
  businessId,
  suggestions,
  existing,
  city,
}: {
  city: string
  businessId: string
  suggestions: string[]
  existing: string[]
}) {
  const [text, setText] = useState("")
  const [more, setMore] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const keywordy = looksLikeKeyword(text)
  const offered = [...more, ...suggestions].filter((s, i, xs) => !existing.includes(s) && xs.indexOf(s) === i)

  function add(texts: string[]) {
    const f = new FormData()
    f.set("business_id", businessId)
    for (const t of texts) f.append("text", t)
    start(async () => {
      await addPromptAction(f)
      setText("")
    })
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="label" htmlFor="prompt">
          Add a question, the way a customer would ask AI
        </label>
        <div className="flex gap-2">
          <input
            id="prompt"
            className="input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Our AC died in {area} and it's 95 out. Who can come today?"
            maxLength={480}
          />
          <button className="btn shrink-0" disabled={!text.trim() || pending} onClick={() => add([text])} type="button">
            Add
          </button>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Write <code>{"{area}"}</code> where the town or neighborhood goes, and the scan asks it once for each area you serve.
        </p>
        {keywordy && (
          <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            That reads like a search keyword. People ask AI full questions, so answers to it won&apos;t match what your
            customers see.{" "}
            <button type="button" className="font-semibold underline" onClick={() => setText(rewriteKeyword(text, "{area}", city))}>
              Rewrite it as a question
            </button>
          </div>
        )}
      </div>

      {offered.length > 0 && (
        <div>
          <p className="eyebrow">Suggested questions</p>
          <ul className="mt-2 space-y-1.5">
            {offered.map((s) => (
              <li key={s} className="flex items-start gap-2 text-sm">
                <button
                  type="button"
                  className="mt-0.5 shrink-0 rounded border border-slate-300 px-1.5 text-xs font-semibold text-slate-600 hover:border-brand hover:text-brand"
                  onClick={() => add([s])}
                  disabled={pending}
                  aria-label={`Add: ${s}`}
                >
                  + Add
                </button>
                <span className="text-slate-700">{s}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center gap-3">
        <button
          type="button"
          className="btn-ghost"
          disabled={pending}
          onClick={() =>
            start(async () => {
              setError(null)
              const res = await suggestMoreAction(businessId)
              if (res.error) setError(res.error)
              else setMore(res.prompts ?? [])
            })
          }
        >
          {pending ? "Writing…" : "Suggest more for this business"}
        </button>
        <span className="text-xs text-slate-500">8 credits</span>
        {error && <span className="text-sm text-red-600">{error}</span>}
      </div>
    </div>
  )
}
