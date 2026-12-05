"use client"

import { useActionState, useState } from "react"
import { startScanAction, weeklyAction } from "@/app/actions"
import { ALL_PLATFORMS, PLATFORM_LABEL, estimateCredits, planJobs, type Platform } from "@/lib/aggregate"

interface Props {
  businessId: string
  city: string
  prompts: { id: string; text: string }[]
  areas: { id: string; name: string }[]
}

function usePlan(p: Props, platforms: Platform[], samples: number, matching = true) {
  const jobs = planJobs({ city: p.city, prompts: p.prompts, areas: p.areas, platforms })
  const credits = estimateCredits(jobs, samples, matching)
  return { jobs: jobs.length, credits, dollars: (credits * 0.005).toFixed(2) }
}

function PlatformPicker({ value, onChange }: { value: Platform[]; onChange: (v: Platform[]) => void }) {
  return (
    <div className="flex flex-wrap gap-3">
      {ALL_PLATFORMS.map((p) => (
        <label key={p} className="inline-flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="platform"
            value={p}
            checked={value.includes(p)}
            onChange={(e) => onChange(e.target.checked ? [...value, p] : value.filter((x) => x !== p))}
          />
          {PLATFORM_LABEL[p]}
        </label>
      ))}
    </div>
  )
}

const TOP_UP = "https://localseodata.com/dashboard"

export function ScanForm(props: Props & { credits: number | null }) {
  const [state, action, pending] = useActionState(startScanAction, null)
  const [platforms, setPlatforms] = useState<Platform[]>([...ALL_PLATFORMS])
  const [samples, setSamples] = useState(5)
  const plan = usePlan(props, platforms, samples)
  const short = props.credits !== null && plan.credits > props.credits
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="business_id" value={props.businessId} />
      <PlatformPicker value={platforms} onChange={setPlatforms} />
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label htmlFor="samples">Ask each question</label>
        <select id="samples" name="samples" className="input w-auto" value={samples} onChange={(e) => setSamples(Number(e.target.value))}>
          {[3, 5, 8, 10].map((n) => (
            <option key={n} value={n}>
              {n} times
            </option>
          ))}
        </select>
        <span className="text-slate-500">AI answers change from run to run, so each one is asked several times.</span>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button className="btn" disabled={pending || !plan.jobs || short}>
          {pending ? "Starting…" : "Run scan"}
        </button>
        <span className="text-sm text-slate-600">
          {plan.jobs} questions × {samples} · about <strong>{plan.credits.toLocaleString()} credits</strong> (${plan.dollars})
          {props.credits !== null && <> · you have {props.credits.toLocaleString()}</>}
        </span>
      </div>
      {short && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          That&apos;s more credits than your key has. Ask each question fewer times, pick fewer AIs or remove an area, or{" "}
          <a href={TOP_UP} className="font-semibold underline">
            top up your credits
          </a>
          .
        </p>
      )}
      {state?.error && (
        <p className="text-sm text-red-600">
          {state.error}{" "}
          {"topUp" in state && state.topUp && (
            <a href={TOP_UP} className="font-semibold underline">
              Top up →
            </a>
          )}
        </p>
      )}
    </form>
  )
}

export function WeeklyForm(
  props: Props & {
    enabled: boolean
    current: { platforms: Platform[]; samples: number; email: boolean; slack?: string; webhook?: string } | null
  },
) {
  const [state, action, pending] = useActionState(weeklyAction, null)
  const [platforms, setPlatforms] = useState<Platform[]>(props.current?.platforms ?? [...ALL_PLATFORMS])
  const [samples, setSamples] = useState(props.current?.samples ?? 5)
  const plan = usePlan(props, platforms, samples, false)
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="business_id" value={props.businessId} />
      <PlatformPicker value={platforms} onChange={setPlatforms} />
      <div className="flex items-center gap-3 text-sm">
        <label htmlFor="weekly-samples">Ask each question</label>
        <select
          id="weekly-samples"
          name="samples"
          className="input w-auto"
          value={samples}
          onChange={(e) => setSamples(Number(e.target.value))}
        >
          {[3, 5, 8, 10].map((n) => (
            <option key={n} value={n}>
              {n} times
            </option>
          ))}
        </select>
      </div>
      <fieldset className="space-y-2">
        <legend className="label">Alert me when the numbers move</legend>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="email" defaultChecked={props.current?.email ?? true} />
          Email (to the address on your Local SEO Data account)
        </label>
        <input name="slack" className="input" defaultValue={props.current?.slack} placeholder="Slack incoming webhook URL (optional)" />
        <input name="webhook" className="input" defaultValue={props.current?.webhook} placeholder="Webhook URL (optional)" />
      </fieldset>
      <p className="text-sm text-slate-600">
        Runs every Monday: about <strong>{plan.credits.toLocaleString()} credits</strong> (${plan.dollars}) a week.
      </p>
      <div className="flex gap-3">
        <button className="btn" name="intent" value="on" disabled={pending}>
          {props.enabled ? "Save" : "Turn on weekly re-runs"}
        </button>
        {props.enabled && (
          <button className="btn-ghost" name="intent" value="off" disabled={pending}>
            Turn off
          </button>
        )}
      </div>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-sm text-emerald-700">{state.ok}</p>}
    </form>
  )
}
