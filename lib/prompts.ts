// The prompt helper. People ask AI full questions with a situation, a need
// and a place, not keyword strings, so every template reads like one.
//
// `{area}` is replaced by each area the business serves when a scan runs, so
// one prompt becomes "…in Hyde Park…", "…in Seminole Heights…" and so on.
// ChatGPT and Gemini can't be checked from a location, so naming the area in
// the question is how a scan sees the local differences there.

export interface Category {
  id: string
  label: string
  templates: string[]
}

export const CATEGORIES: Category[] = [
  {
    id: "plumber",
    label: "Plumber",
    templates: [
      "My water heater just burst in {area}. Who can come out tonight?",
      "Our kitchen sink is backing up in {area}. Which plumber should we call today?",
      "We just moved to {area} and need a reliable plumber for a leaking pipe. Who do you recommend?",
      "Who is the most trustworthy plumber in {area} for a bathroom remodel?",
      "I think we have a slab leak in {area}. Which plumbers actually know how to find one?",
      "Our toilet keeps running and the landlord won't help. Is there an affordable plumber in {area}?",
    ],
  },
  {
    id: "hvac",
    label: "HVAC / Heating & cooling",
    templates: [
      "Our AC died in {area} and it's 95 out. Who can come today?",
      "The furnace stopped working overnight in {area}. Who does emergency heating repair?",
      "We're replacing an old AC unit in {area}. Which companies give honest quotes?",
      "Who services heat pumps in {area}? Ours is making a grinding noise.",
      "What's the best-rated HVAC company in {area} for a yearly maintenance plan?",
    ],
  },
  {
    id: "electrician",
    label: "Electrician",
    templates: [
      "Half the outlets in our house in {area} stopped working. Who can come out today?",
      "We want an EV charger installed at home in {area}. Which electricians do that?",
      "Our breaker keeps tripping in {area}. Who's a licensed electrician I can trust?",
      "Who can upgrade an old electrical panel in {area} without overcharging?",
      "We're buying an older home in {area}. Which electrician should do the inspection?",
    ],
  },
  {
    id: "roofer",
    label: "Roofer",
    templates: [
      "A storm tore shingles off our roof in {area}. Who can tarp it today?",
      "Our ceiling has a water stain after the rain in {area}. Which roofers do honest repairs?",
      "We need a full roof replacement in {area}. Who do people trust for that?",
      "Which roofing companies in {area} help with insurance claims after hail?",
      "Who installs metal roofs in {area}?",
    ],
  },
  {
    id: "dentist",
    label: "Dentist",
    templates: [
      "I cracked a tooth and I'm in {area}. Which dentist can see me today?",
      "We just moved to {area}. Who's a good family dentist that takes new patients?",
      "I'm nervous about the dentist. Is there a gentle dentist in {area} who does sedation?",
      "Which dentists in {area} are good for Invisalign?",
      "Who does affordable dental implants in {area}?",
      "My kid needs a pediatric dentist in {area}. Who do parents recommend?",
    ],
  },
  {
    id: "lawyer",
    label: "Lawyer",
    templates: [
      "I was rear-ended in {area} and the other driver's insurance is stalling. Which lawyer should I call?",
      "Who's a good divorce lawyer in {area} for a case with kids involved?",
      "I got a DUI in {area} last night. Which defense attorney should I talk to?",
      "We need someone to write our wills in {area}. Which estate planning lawyers are good?",
      "I was hurt at work in {area}. Who handles workers' comp claims?",
    ],
  },
  {
    id: "auto_repair",
    label: "Auto repair",
    templates: [
      "My check engine light came on in {area}. Which mechanic won't rip me off?",
      "Our car's brakes are grinding in {area}. Who can look at them today?",
      "Who's the most honest auto shop in {area} for an older Honda?",
      "My car won't start and I'm in {area}. Who does mobile repair or towing?",
      "Which shops in {area} do good work on European cars?",
    ],
  },
  {
    id: "restaurant",
    label: "Restaurant",
    templates: [
      "We're in {area} tonight with two kids. Where should we eat?",
      "What's the best place for a date night dinner in {area}?",
      "Where can I get really good tacos in {area}?",
      "We need a restaurant in {area} with a private room for 15 people. Any ideas?",
      "Where's a good brunch spot in {area} that takes reservations?",
    ],
  },
  {
    id: "landscaping",
    label: "Landscaping / snow removal",
    templates: [
      "We just got two feet of snow in {area}. Who can plow our driveway today?",
      "Who does weekly lawn mowing in {area} at a fair price?",
      "We want our backyard redone with a patio in {area}. Which landscapers are good?",
      "A tree fell in our yard in {area} after the storm. Who can remove it fast?",
      "Who sets up seasonal snow removal contracts in {area}?",
    ],
  },
  {
    id: "locksmith",
    label: "Locksmith",
    templates: [
      "I'm locked out of my house in {area}. Who can come right now?",
      "We just moved into a place in {area}. Who can rekey all the locks today?",
      "I lost my only car key in {area}. Which locksmith can make a new one?",
      "Who installs smart locks in {area}?",
    ],
  },
  {
    id: "pest_control",
    label: "Pest control",
    templates: [
      "We found mice in the kitchen in {area}. Who can come out this week?",
      "I think we have termites in {area}. Which pest control company should inspect?",
      "Is there a pet-safe exterminator in {area} for ants?",
      "We have a wasp nest by the front door in {area}. Who removes them?",
    ],
  },
  {
    id: "cleaning",
    label: "Cleaning service",
    templates: [
      "We're moving out of an apartment in {area}. Who does a good move-out clean?",
      "Who's a reliable house cleaner in {area} for every other week?",
      "We need the carpets deep cleaned in {area} after a pet accident. Who's good?",
      "Which cleaning companies in {area} are insured and background-checked?",
    ],
  },
  {
    id: "vet",
    label: "Veterinarian",
    templates: [
      "My dog ate chocolate and we're in {area}. Which vet can see him now?",
      "We just adopted a kitten in {area}. Who's a good vet for her first checkup?",
      "Which vets in {area} are good with anxious dogs?",
      "Is there an affordable vet in {area} for spaying?",
    ],
  },
  {
    id: "chiropractor",
    label: "Chiropractor / physical therapy",
    templates: [
      "I threw out my back in {area}. Which chiropractor can see me today?",
      "Who's a good physical therapist in {area} after knee surgery?",
      "I have neck pain from working at a desk. Is there a chiropractor in {area} people trust?",
      "Which sports massage or chiro clinics in {area} work with runners?",
    ],
  },
  {
    id: "real_estate",
    label: "Real estate agent",
    templates: [
      "We're selling our house in {area}. Which agent should we interview?",
      "First-time buyers looking in {area}. Who's a patient real estate agent?",
      "Which agents know the {area} market best for condos?",
      "We're relocating to {area} for work. Who helps out-of-town buyers?",
    ],
  },
]

export const GENERIC: Category = {
  id: "other",
  label: "Other",
  templates: [
    "I need a {category} in {area} today. Who should I call?",
    "We just moved to {area}. Who's a {category} people actually trust?",
    "Who's the best-reviewed {category} in {area}?",
    "Is there an affordable {category} in {area} who does good work?",
    "Which {category} in {area} would you recommend to a friend?",
  ],
}

export function categoryById(id: string): Category {
  return CATEGORIES.find((c) => c.id === id) ?? GENERIC
}

/** Templates for a business, with its category filled in and `{area}` kept. */
export function suggestions(categoryId: string, categoryLabel: string): string[] {
  const c = categoryById(categoryId)
  const name = (categoryLabel || "local business").toLowerCase()
  return c.templates.map((t) => t.replaceAll("{category}", name))
}

/** A prompt as it is sent for one area. */
export function fillArea(prompt: string, area: string): string {
  return prompt.replaceAll("{area}", area)
}

export function hasArea(prompt: string): boolean {
  return prompt.includes("{area}")
}

/**
 * Keyword-style input: short, no question and no situation. "best plumber
 * tampa" gets a nudge, because AI answers to it won't match what customers see.
 */
export function looksLikeKeyword(prompt: string): boolean {
  const t = prompt.trim()
  if (!t) return false
  const words = t.split(/\s+/).length
  const question = /[?]$/.test(t) || /^(who|what|which|where|how|is|are|can|should|do|does)\b/i.test(t)
  const situation = /\b(i|we|my|our|me|us)\b/i.test(t)
  return words <= 6 && !question && !situation
}

/** One-click rewrite of a keyword into a question a person would ask. */
export function rewriteKeyword(keyword: string, area = "{area}", city = ""): string {
  let k = keyword.trim().replace(/[.?!]+$/, "")
  // The place goes in {area}, so drop the city if the keyword names it.
  const town = city.split(",")[0].trim()
  if (town) k = k.replace(new RegExp(`\\b${town.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "ig"), " ")
  // Drop "best", "top", "near me" and a trailing place: the question supplies them.
  k = k.replace(/\b(best|top|top rated|cheap|near me|nearby|in my area)\b/gi, " ").replace(/\s+/g, " ").trim()
  if (area !== "{area}" && k.toLowerCase().endsWith(area.toLowerCase())) k = k.slice(0, -area.length).trim()
  const thing = k || "local business"
  const article = /^[aeiou]/i.test(thing) ? "an" : "a"
  return `I need ${article} ${thing} in ${area}. Who would you recommend, and why?`
}

/** The question sent to the AI that writes more prompts for one business. */
export function suggestMorePrompt(b: { category: string; city: string; name: string }): string {
  return (
    `Write 8 questions a real customer might type into ChatGPT when looking for a ${b.category} near ${b.city}. ` +
    "Each should describe a situation and a need in the first person, like " +
    `"Our AC died and it's 95 out. Who can come today?", and name the neighborhood or town as {area}. ` +
    `Do not mention ${b.name} or any business name. Return only the questions, one per line, no numbering.`
  )
}

/** Lines of an AI answer that look like questions, cleaned up. */
export function parseSuggested(text: string): string[] {
  return text
    .split("\n")
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").replace(/^"|"$/g, "").trim())
    .filter((l) => l.length > 15 && l.length < 300 && /[?]$/.test(l))
    .slice(0, 10)
}
