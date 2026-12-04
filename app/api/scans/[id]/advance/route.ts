import { NextResponse } from "next/server"
import { isSignedIn } from "@/lib/auth"
import { one } from "@/lib/db"
import { getBusiness } from "@/lib/businesses"
import { advanceScan } from "@/lib/scan"

export const dynamic = "force-dynamic"
export const maxDuration = 60

/** One step of a running scan: submit a few questions, collect finished ones. */
export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isSignedIn())) return NextResponse.json({ error: "Sign in first." }, { status: 401 })
  const { id } = await params
  const scan = await one<{ business_id: string }>("SELECT business_id FROM scans WHERE id = ?", id)
  const business = scan && (await getBusiness(scan.business_id))
  if (!business) return NextResponse.json({ error: "Scan not found." }, { status: 404 })
  return NextResponse.json(await advanceScan(id, business))
}
