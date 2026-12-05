import { CATEGORIES } from "@/lib/prompts"
import { requireAuth } from "@/lib/auth"
import { NewBusinessForm } from "./form"

export default async function NewBusinessPage() {
  await requireAuth()
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-2xl font-bold tracking-tight">Add a business</h1>
      <p className="mt-2 text-sm text-slate-600">
        The name and website are how the tracker tells this business apart from others the AIs name.
      </p>
      <NewBusinessForm categories={CATEGORIES.map((c) => ({ id: c.id, label: c.label }))} />
    </div>
  )
}
