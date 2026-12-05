"use client"

import { useActionState, useState } from "react"
import { updateBusinessAction } from "@/app/actions"

export function EditBusiness({
  business,
  categories,
  category,
}: {
  business: { id: string; name: string; city: string; website: string | null }
  categories: { id: string; label: string }[]
  category: { id: string; label: string }
}) {
  const [state, action, pending] = useActionState(updateBusinessAction, null)
  const [cat, setCat] = useState(categories.some((c) => c.id === category.id) ? category.id : "other")
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="id" value={business.id} />
      <div>
        <label className="label" htmlFor="edit-name">
          Business name
        </label>
        <input id="edit-name" name="name" className="input" defaultValue={business.name} required />
      </div>
      <div>
        <label className="label" htmlFor="edit-city">
          City
        </label>
        <input id="edit-city" name="city" className="input" defaultValue={business.city} required />
      </div>
      <div>
        <label className="label" htmlFor="edit-website">
          Website
        </label>
        <input id="edit-website" name="website" className="input" defaultValue={business.website ?? ""} />
      </div>
      <div>
        <label className="label" htmlFor="edit-category">
          Category
        </label>
        <select id="edit-category" name="category" className="input" value={cat} onChange={(e) => setCat(e.target.value)}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
          <option value="other">Something else</option>
        </select>
        {cat === "other" && (
          <input name="category_other" className="input mt-2" defaultValue={category.id === "other" ? category.label : ""} required />
        )}
      </div>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn" disabled={pending}>
          {pending ? "Saving…" : "Save details"}
        </button>
        <span className="text-xs text-slate-500">
          The name and website are what the tracker matches in AI answers. Past scans keep the results they had.
        </span>
      </div>
      {state?.error && <p className="text-sm text-red-600 sm:col-span-2">{state.error}</p>}
      {state?.ok && <p className="text-sm text-emerald-700 sm:col-span-2">{state.ok}</p>}
    </form>
  )
}
