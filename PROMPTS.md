# Prompts
No LLM is called in this MVP. Intake is a deterministic parser
(`lib/parser.ts`) behind `POST /api/intake`.
Planned LLM upgrade prompt (not yet used): "Extract one LLM workload from the
user text as JSON with fields name, providerId, tier, monthlyRequests,
avgInputTokens, avgOutputTokens, cacheablePct, batchablePct, simplePct,
qualityCritical, latencySensitive. Use null for anything not stated. Return
JSON only." Output must pass `validateWorkload()`; on any failure, fall back
to the deterministic parser. API key: server-only environment variable,
never in this repo or the client bundle.
