/** Download links for a scan's CSV exports. */
export function CsvLinks({ scanId }: { scanId: string }) {
  const base = `/api/scans/${scanId}/csv`
  return (
    <span className="no-print inline-flex items-baseline gap-2 text-slate-500">
      <span>CSV:</span>
      <a href={`${base}?kind=questions`} className="text-brand hover:underline" download>
        by question
      </a>
      <a href={`${base}?kind=competitors`} className="text-brand hover:underline" download>
        competitors
      </a>
      <a href={`${base}?kind=sources`} className="text-brand hover:underline" download>
        sources
      </a>
    </span>
  )
}
