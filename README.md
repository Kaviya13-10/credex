# Meterline by Credex — LLM Cost Optimizer (MVP)

Built 2026-12-16. Paste workloads (form or plain English), get a deterministic,
auditable estimate of current vs optimized LLM spend, and share the report by URL.

## Run
```bash
npm install
npm run dev     # http://localhost:3000
npm test        # vitest
npm run build
```
## Features
- Multi-line workload form, 6 providers x flagship/mid/small tiers, persisted to localStorage
- Deterministic engine: downgrade -> route simple -> repeated-prefix cache -> batch share -> committed-use (flat 20%), sequential so savings never double-count
- Results: current vs optimized + savings-by-lever charts (CSS bars), monthly and annual savings, honest verdict (<$50/mo: paid audit not worth it; >$1,000/mo: Meterline audit), top-3 recommendations, per-workload table
- Providers: OpenAI, Anthropic, Google Gemini, Mistral AI, DeepSeek, Meta Llama (hosted)
- Workload fields include task type, quality requirement, repeated-prefix % and batch-share %
- Plain-English intake via `POST /api/intake` (deterministic parser stub, schema-validated, fallback with warnings; no secret in repo)
- Lead form (localStorage only in MVP) and shareable report encoded in `?r=` URL
- Open Graph / Twitter meta tags

## Honest gaps
Not deployed, no GitHub repo yet, no backend/CRM/email, no demo video,
no customer conversations yet. Prices are illustrative — verify official pages
(see PRICING_SOURCES.md) before quoting anyone.
