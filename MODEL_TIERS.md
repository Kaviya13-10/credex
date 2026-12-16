# Model Tiers
Each provider is modelled in three classes so workloads can be compared
without chasing exact model names:
- Flagship: highest capability, highest price. Default assumption for quality-critical work.
- Mid: everyday production tier; the engine's downgrade target from flagship.
- Small: cheapest tier; downgrade target from mid and routing target for simple requests.
Downgrade is skipped for quality-critical workloads. Routing sends the
"simple %" share to the cheapest small tier across providers (blended price).
Exact model mapping and prices must be verified on official pricing pages
(see PRICING_SOURCES.md) — tier labels here are classes, not product claims.
