# Local AI Visibility Tracker

**Free, open-source AI visibility tracker for local businesses.** See how often ChatGPT, Gemini and Google AI Mode recommend a business, town by town, who they recommend instead, and which sites they cite. Deploy it in one click, own it for good.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Flocalseodata%2Flocal-ai-visibility-tracker&env=LSD_API_KEY&envDescription=Your%20Local%20SEO%20Data%20API%20key.%20New%20accounts%20get%20400%20free%20credits.&envLink=https%3A%2F%2Flocalseodata.com%2Fsignup&project-name=local-ai-visibility-tracker&repository-name=local-ai-visibility-tracker&products=%5B%7B%22type%22%3A%22integration%22%2C%22protocol%22%3A%22storage%22%2C%22productSlug%22%3A%22neon%22%2C%22integrationSlug%22%3A%22neon%22%7D%5D)
[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https%3A%2F%2Fgithub.com%2Flocalseodata%2Flocal-ai-visibility-tracker)
[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https%3A%2F%2Fgithub.com%2Flocalseodata%2Flocal-ai-visibility-tracker)

The only setting is `LSD_API_KEY`, a [Local SEO Data](https://localseodata.com/ai-visibility-tracker) API key. New accounts get 400 free credits, enough for four quick scans.

## What it does

- **Questions people actually ask.** Add a business and pick from ready-made questions for its category, worded the way people talk to AI: *"We just got two feet of snow in Orchard Park. Who can plow our driveway today?"* Type a bare keyword and it offers a better question in one click. "Suggest more" writes questions for that exact business.
- **Town by town.** Pick the towns, neighborhoods or ZIP codes you serve. Google AI Mode is checked from each area and drawn as an area map. ChatGPT and Gemini can't be checked from a location, so the tracker asks them with each area named in the question, the way people often ask anyway.
- **A share of answers, not a coin flip.** AI answers change from run to run, so every question is asked several times on each AI.
- **Who you're losing to.** Every business the AIs recommend instead, ranked by how often.
- **Which sources to work on.** The sites each AI cited, so you know which directories and review sites to get listed and reviewed on.
- **Weekly re-runs and alerts.** Turn on weekly re-runs and get an email, Slack message or webhook when the numbers move. They run on your Local SEO Data account, so there's nothing to schedule on your host.
- **White-label reports.** Every business gets a client report link with your logo and colour, and it saves as a PDF.
- **CSV export.** Download any scan by question, by competitor or by cited source, ready for a spreadsheet or a client deck.
- **No surprise spend.** Every scan shows its credit cost first, and the tracker won't start one your balance can't cover.

## What it costs to run

You pay only for the data, at Local SEO Data's per-call prices (1 credit = $0.005):

| Scan | Areas × asks × AIs | Credits | Cost |
|---|---|---|---|
| Quick | 3 × 3 × ChatGPT, Gemini, AI Mode | ~100 | ~$0.50 |
| Standard | 9 × 5 × ChatGPT, Gemini, AI Mode | ~480 | ~$2.40 |

Each ask costs 4 credits on ChatGPT and Gemini and 2 on Google AI Mode, plus 1 credit per question to match the business. The app shows the exact estimate before every scan.

## Deploy

**Vercel, Netlify or Render:** click a button above and paste your key. Each one sets up a Postgres database for you.

**Docker:**

```bash
docker run -p 3000:3000 \
  -e LSD_API_KEY=sk_live_your_key \
  -v tracker-data:/app/data \
  ghcr.io/localseodata/local-ai-visibility-tracker
```

Then open http://localhost:3000 and sign in with the same key. Without a database URL the tracker stores everything in SQLite in `/app/data`, so keep the volume.

**From source:**

```bash
npm install
LSD_API_KEY=sk_live_your_key npm run dev
```

### Settings

| Variable | |
|---|---|
| `LSD_API_KEY` | Required. Your Local SEO Data API key. You also sign in with it, so only people with the key can spend its credits. |
| `DATABASE_URL` | Optional. Postgres connection string. `POSTGRES_URL` and `NETLIFY_DATABASE_URL` are read too, which is how the deploy buttons connect storage. Without one, SQLite in `./data`. |
| `DATA_DIR` | Optional. Where the SQLite file goes. |
| `DEMO_MODE` | Optional. Set to `true` to let anyone browse the businesses and results without signing in. Visitors can't add, edit, scan or change settings; you sign in with the key to do that. Good for a public showcase. |

## How it works

| Step | API call |
|---|---|
| Ask each question several times | [`POST /v1/ai/sample`](https://localseodata.com/ai-rank-tracker-api), collected from `/v1/ai/sample/status` |
| Decide whether a recommended business is this one | [`POST /v1/ai/match`](https://localseodata.com/docs) |
| Write more questions for a business | [`POST /v1/ai/llm-response`](https://localseodata.com/ai-llm-response-api) |
| Weekly re-runs and alerts | [`/v1/monitors`](https://localseodata.com/docs) |

The code is small on purpose: `lib/lsd.ts` is the API client, `lib/scan.ts` runs a scan, `lib/aggregate.ts` adds up the answers (and is unit tested), `lib/prompts.ts` holds the question templates, and `lib/db.ts` stores it all in SQLite or Postgres.

Prefer to ask in plain English? Connect [Local SEO Data's MCP server](https://localseodata.com/docs/mcp-server) to ChatGPT, Claude or Cursor and ask for the same thing.

## License

MIT
