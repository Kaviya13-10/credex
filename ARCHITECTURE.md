# Architecture
Next.js (App Router) + TypeScript, single page client app + one API route.
- `lib/providers.ts` — 6 providers, 3 tiers, illustrative $/1M token prices + official pricing URLs
- `lib/engine.ts` — pure deterministic optimizer. Levers apply sequentially to remaining cost; each saving = before-after that step, so the sum of lever savings equals total saving (tested). Commit discount applied once at portfolio level.
- `lib/parser.ts` — regex plain-English intake + `validateWorkload` schema check + defaults-with-warnings fallback
- `lib/share.ts` — base64url JSON report in URL, validated on decode
- `app/page.tsx` — form, localStorage persistence, chart, top-3, lead form, share button
- `app/api/intake/route.ts` — server stub: validates input, runs parser. LLM upgrade path documented in-file; key must be server-only env, never committed.
State: localStorage only (workloads, leads). No database, no auth, no external calls at runtime.
