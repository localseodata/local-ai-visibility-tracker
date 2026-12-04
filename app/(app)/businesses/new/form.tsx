"use client"

import { useActionState, useState } from "react"
import { createBusinessAction } from "../../../actions"

export function NewBusinessForm({ categories }: { categories: { id: string; label: string }[] }) {
  const [state, action, pending] = useActionState(createBusinessAction, null)
  const [category, setCategory] = useState(categories[0]?.id ?? "other")
  return (
    <form action={action} className="card mt-6 space-y-4">
      <div>
        <label className="label" htmlFor="name">
          Business name
        </label>
        <input id="name" name="name" className="input" placeholder="Bay Area Plumbing" required />
      </div>
      <div>
        <label className="label" htmlFor="city">
          City
        </label>
        <input id="city" name="city" className="input" placeholder="Tampa, FL" required />
      </div>
      <div>
        <label className="label" htmlFor="website">
          Website <span className="font-normal text-slate-400">(recommended)</span>
        </label>
        <input id="website" name="website" className="input" placeholder="https://bayareaplumbing.com" />
      </div>
      <div>
        <label className="label" htmlFor="category">
          Category
        </label>
        <select id="category" name="category" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
          <option value="other">Something else</option>
        </select>
        {category === "other" && (
          <input name="category_other" className="input mt-2" placeholder="e.g. wedding photographer" required />
        )}
      </div>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button className="btn" disabled={pending}>
        {pending ? "Adding…" : "Add business"}
      </button>
    </form>
  )
}
