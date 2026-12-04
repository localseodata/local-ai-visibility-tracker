// Share of answers over time, one line per AI. Plain SVG, no chart library.

import { PLATFORM_LABEL } from "@/lib/aggregate"

const COLORS: Record<string, string> = {
  chat_gpt: "#10a37f",
  gemini: "#4f7df3",
  google_ai_mode: "#ea8a2e",
}

export interface TrendPoint {
  at: string
  rates: Record<string, number | null>
}

export function TrendChart({ points }: { points: TrendPoint[] }) {
  if (points.length < 2) {
    return <p className="text-sm text-slate-500">Run a second scan, or turn on weekly re-runs, to see the trend.</p>
  }
  const W = 640
  const H = 200
  const pad = { l: 36, r: 12, t: 10, b: 26 }
  const xs = points.map((p) => new Date(p.at).getTime())
  const min = Math.min(...xs)
  const max = Math.max(...xs)
  const x = (t: number) => pad.l + ((t - min) / Math.max(1, max - min)) * (W - pad.l - pad.r)
  const y = (r: number) => pad.t + (1 - r) * (H - pad.t - pad.b)
  const platforms = Object.keys(COLORS).filter((p) => points.some((pt) => pt.rates[p] !== null && pt.rates[p] !== undefined))
  const fmt = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" })

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Share of answers over time">
        {[0, 0.25, 0.5, 0.75, 1].map((g) => (
          <g key={g}>
            <line x1={pad.l} x2={W - pad.r} y1={y(g)} y2={y(g)} stroke="#e2e8f0" />
            <text x={pad.l - 6} y={y(g) + 4} textAnchor="end" fontSize="10" fill="#64748b">
              {Math.round(g * 100)}%
            </text>
          </g>
        ))}
        <text x={pad.l} y={H - 6} fontSize="10" fill="#64748b">
          {fmt(min)}
        </text>
        <text x={W - pad.r} y={H - 6} fontSize="10" fill="#64748b" textAnchor="end">
          {fmt(max)}
        </text>
        {platforms.map((p) => {
          const pts = points
            .map((pt, i) => ({ t: xs[i], r: pt.rates[p] }))
            .filter((v): v is { t: number; r: number } => typeof v.r === "number")
          const d = pts.map((v, i) => `${i ? "L" : "M"}${x(v.t).toFixed(1)},${y(v.r).toFixed(1)}`).join(" ")
          return (
            <g key={p}>
              <path d={d} fill="none" stroke={COLORS[p]} strokeWidth="2" />
              {pts.map((v, i) => (
                <circle key={i} cx={x(v.t)} cy={y(v.r)} r="3" fill={COLORS[p]}>
                  <title>{`${PLATFORM_LABEL[p]} ${fmt(v.t)}: ${Math.round(v.r * 100)}%`}</title>
                </circle>
              ))}
            </g>
          )
        })}
      </svg>
      <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
        {platforms.map((p) => (
          <span key={p} className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: COLORS[p] }} />
            {PLATFORM_LABEL[p]}
          </span>
        ))}
      </div>
    </div>
  )
}
