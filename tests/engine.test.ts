import { describe, it, expect } from "vitest";
import { optimizeLine, optimizePortfolio, commitRateFor, verdictFor, Workload } from "../lib/engine";
import { PROVIDERS } from "../lib/providers";
import { parseIntake, validateWorkload } from "../lib/parser";
import { encodeReport, decodeReport } from "../lib/share";

const base: Workload = { id: "t", name: "Test", providerId: "openai", tier: "flagship",
  taskType: "Support / chat", qualityRequirement: "standard",
  monthlyRequests: 100000, avgInputTokens: 1000, avgOutputTokens: 500,
  repeatedPrefixPct: 0, batchSharePct: 0, simplePct: 0, latencySensitive: false };

describe("engine", () => {
  it("computes current cost from tokens and price", () => {
    const r = optimizeLine({ ...base, qualityRequirement: "critical" });
    expect(r.current).toBeCloseTo(100 * 2.5 + 50 * 10, 6); // 100M in, 50M out
    expect(r.optimized).toBeCloseTo(r.current, 6);
  });
  it("downgrades flagship to mid when not quality-critical", () => {
    const r = optimizeLine(base);
    expect(r.finalTier).toBe("mid");
    expect(r.optimized).toBeLessThan(r.current);
  });
  it("never double-counts: lever savings sum to total saving", () => {
    const w = { ...base, repeatedPrefixPct: 60, batchSharePct: 50, simplePct: 70 };
    const r = optimizeLine(w);
    const sum = r.levers.reduce((a, l) => a + l.saving, 0);
    expect(sum).toBeCloseTo(r.saving, 6);
    expect(r.optimized).toBeGreaterThanOrEqual(0);
  });
  it("skips batch when latency-sensitive", () => {
    const r = optimizeLine({ ...base, batchSharePct: 100, latencySensitive: true });
    expect(r.levers.find(l => l.lever === "Batch processing")!.saving).toBe(0);
  });
  it("caching only discounts input cost", () => {
    const r = optimizeLine({ ...base, qualityRequirement: "critical", repeatedPrefixPct: 100 });
    expect(r.optimized).toBeCloseTo(250 * 0.1 + 500, 6);
  });
  it("committed-use is a flat 20% and portfolio totals hold", () => {
    expect(commitRateFor(50)).toBe(0.20); expect(commitRateFor(50000)).toBe(0.20);
    const p = optimizePortfolio([base, { ...base, id: "t2", name: "B" }]);
    expect(p.current).toBeCloseTo(p.lines.reduce((a, l) => a + l.current, 0), 6);
    expect(p.optimized).toBeCloseTo(p.optimizedBeforeCommit - p.commitSaving, 6);
    expect(p.top3.length).toBeGreaterThan(0);
    expect(p.top3[0].saving).toBeGreaterThanOrEqual(p.top3[p.top3.length - 1].saving);
    expect(p.commitRate).toBe(0.20);
    expect(p.annualSaving).toBeCloseTo(p.saving * 12, 6);
    expect(p.byLever.reduce((a, l) => a + l.saving, 0)).toBeCloseTo(p.saving, 6);
  });
  it("providers are the brief list, no xAI", () => {
    expect(PROVIDERS.map(x => x.name)).toEqual(
      ["OpenAI","Anthropic","Google Gemini","Mistral AI","DeepSeek","Meta Llama (hosted)"]);
  });
  it("honest verdict thresholds", () => {
    expect(verdictFor(49)).toContain("not worth it");
    expect(verdictFor(500)).toContain("self-serve");
    expect(verdictFor(1001)).toContain("Meterline audit");
  });
  it("clamps percentages to 0-100", () => {
    const r = optimizeLine({ ...base, repeatedPrefixPct: 500, batchSharePct: -20 });
    expect(r.workload.repeatedPrefixPct).toBe(100);
    expect(r.workload.batchSharePct).toBe(0);
  });
});

describe("parser + share", () => {
  it("parses plain English intake", () => {
    const r = parseIntake("Support chatbot on Claude flagship, 200k requests per month, 1200 input tokens, 350 output tokens, 45% repeated prefix, real-time");
    expect(r.workload.providerId).toBe("anthropic");
    expect(r.workload.monthlyRequests).toBe(200000);
    expect(r.workload.avgInputTokens).toBe(1200);
    expect(r.workload.avgOutputTokens).toBe(350);
    expect(r.workload.repeatedPrefixPct).toBe(45);
    expect(r.workload.taskType).toBe("Support / chat");
    expect(r.workload.latencySensitive).toBe(true);
    expect(validateWorkload(r.workload)).toEqual([]);
  });
  it("falls back with warnings on vague input", () => {
    const r = parseIntake("we use AI a lot");
    expect(r.source).toBe("fallback");
    expect(r.warnings.length).toBeGreaterThan(0);
    expect(validateWorkload(r.workload)).toEqual([]);
  });
  it("share link round-trips and rejects garbage", () => {
    const encoded = encodeReport([base]);
    expect(decodeReport(encoded)).toEqual([base]);
    expect(decodeReport("not-valid!!!")).toBeNull();
    expect(decodeReport(encodeReport([]))).toBeNull();
  });
});
