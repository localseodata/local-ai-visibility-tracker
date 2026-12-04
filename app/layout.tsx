import type { Metadata } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "Local AI Visibility Tracker",
  description: "How often ChatGPT, Gemini and Google AI Mode recommend a local business, and who they name instead.",
  robots: { index: false, follow: false },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
