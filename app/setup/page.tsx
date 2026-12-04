import { redirect } from "next/navigation"
import { apiKey } from "@/lib/lsd"

export const dynamic = "force-dynamic"

export default function SetupPage() {
  if (apiKey()) redirect("/login")
  return (
    <main className="mx-auto max-w-xl px-4 py-20">
      <p className="eyebrow">Local AI Visibility Tracker</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">One setting left: your API key</h1>
      <p className="mt-4 text-slate-600">
        The tracker runs on a Local SEO Data API key. Add it as an environment variable named{" "}
        <code className="rounded bg-slate-200 px-1.5 py-0.5 text-sm">LSD_API_KEY</code> in your host&apos;s settings,
        then redeploy.
      </p>
      <ol className="mt-6 list-decimal space-y-2 pl-5 text-slate-700">
        <li>
          Get a key at{" "}
          <a className="font-semibold text-brand hover:underline" href="https://localseodata.com/signup">
            localseodata.com/signup
          </a>
          . New accounts get 400 free credits, enough for four quick scans.
        </li>
        <li>
          Vercel, Netlify or Render: Settings → Environment variables → add <code>LSD_API_KEY</code>, then redeploy.
        </li>
        <li>
          Docker: <code>docker run -e LSD_API_KEY=sk_live_… -p 3000:3000 …</code>
        </li>
      </ol>
    </main>
  )
}
