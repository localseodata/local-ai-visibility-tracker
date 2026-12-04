"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"

/** Drives a running scan forward and refreshes the page when it finishes. */
export function ScanProgress({ scanId, total }: { scanId: string; total: number }) {
  const router = useRouter()
  const [done, setDone] = useState(0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let stop = false
    async function step() {
      try {
        const res = await fetch(`/api/scans/${scanId}/advance`, { method: "POST" })
        const body = await res.json()
        if (!res.ok) throw new Error(body.error ?? "Something went wrong.")
        setDone(body.done)
        setError(null)
        if (body.status !== "running") {
          router.refresh()
          return
        }
      } catch (err) {
        setError((err as Error).message)
      }
      if (!stop) setTimeout(step, 4000)
    }
    step()
    return () => {
      stop = true
    }
  }, [scanId, router])

  const share = total ? done / total : 0
  return (
    <div className="card">
      <div className="flex items-baseline justify-between">
        <p className="font-semibold">Asking the AIs…</p>
        <p className="text-sm text-slate-500">
          {done} of {total} questions answered
        </p>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded bg-slate-100">
        <div className="h-full bg-brand transition-all" style={{ width: `${Math.max(3, share * 100)}%` }} />
      </div>
      <p className="mt-3 text-sm text-slate-500">
        Each question is asked several times, so this takes a few minutes. Keep this page open; you can leave and come back.
      </p>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  )
}
