# Tests
`npm test` — vitest, `tests/engine.test.ts`, 10 tests:
1. Current cost from tokens x price
2. Flagship downgrades to mid when allowed
3. Lever savings sum exactly to total saving (no double count)
4. Batch skipped when latency-sensitive
5. Caching discounts input only
6. Commit tiers + portfolio totals + top-3 ordering
7. Percentages clamped 0-100
8. Plain-English intake parsing (provider, volume, tokens, cache %, latency)
9. Vague intake falls back with warnings, still schema-valid
10. Share link round-trips; garbage/empty rejected
CI: `.github/workflows/ci.yml` runs install, test, build (not yet executed on GitHub).
