import { Tier, providerById, cheapestSmall } from "./providers";

export const TASK_TYPES = ["Support / chat","Summarisation","Extraction / classification","Coding","RAG / search","Content generation","Other"] as const;
export type TaskType = typeof TASK_TYPES[number];
export type QualityRequirement = "standard" | "high" | "critical";
export interface Workload {
  id: string; name: string; providerId: string; tier: Tier;
  taskType: TaskType; qualityRequirement: QualityRequirement;
  monthlyRequests: number; avgInputTokens: number; avgOutputTokens: number;
  repeatedPrefixPct: number; // 0-100, share of input that is a repeated prefix (cacheable)
  batchSharePct: number;     // 0-100, share that can run async/batch
  simplePct: number;         // 0-100, share simple enough to route to cheapest small model
  latencySensitive: boolean;
  // Legacy fields accepted on decode/migration only:
  cacheablePct?: number; batchablePct?: number; qualityCritical?: boolean;
}
export const normalizeWorkload = (w: Workload): Workload => ({
  ...w,
  taskType: (TASK_TYPES as readonly string[]).includes(w.taskType) ? w.taskType : "Other",
  qualityRequirement: ["standard","high","critical"].includes(w.qualityRequirement)
    ? w.qualityRequirement : (w.qualityCritical ? "critical" : "standard"),
  repeatedPrefixPct: w.repeatedPrefixPct ?? w.cacheablePct ?? 0,
  batchSharePct: w.batchSharePct ?? w.batchablePct ?? 0,
});
export interface LeverSaving { lever: string; saving: number; note: string }
export interface LineResult {
  workload: Workload; current: number; optimized: number; saving: number;
  levers: LeverSaving[]; finalTier: Tier;
}
export interface PortfolioResult {
  lines: LineResult[]; current: number; optimizedBeforeCommit: number;
  commitSaving: number; commitRate: number; optimized: number; saving: number;
  savingPct: number; annualCurrent: number; annualOptimized: number; annualSaving: number;
  byLever: LeverSaving[]; top3: LeverSaving[]; verdict: string;
}

const clampPct = (n: number) => Math.min(100, Math.max(0, Number.isFinite(n) ? n : 0));
const cost = (w: Workload, inputPer1M: number, outputPer1M: number) => ({
  input: (w.monthlyRequests * w.avgInputTokens / 1e6) * inputPer1M,
  output: (w.monthlyRequests * w.avgOutputTokens / 1e6) * outputPer1M,
});
const DOWN: Record<Tier, Tier> = { flagship: "mid", mid: "small", small: "small" };

/**
 * Deterministic sequential engine. Levers apply in a fixed order to the
 * remaining cost, so each lever's saving is measured on the post-previous-lever
 * state and savings can never double-count:
 *   1 downgrade tier (skipped if quality-critical)
 *   2 route simple share to cheapest small model (blended price)
 *   3 prompt caching: cacheable input tokens billed at 10%
 *   4 batch: batchable share billed at 50% (skipped if latency-sensitive)
 * Committed-use discount is a flat 20% applied once at portfolio level afterwards.
 */
export function optimizeLine(wIn: Workload): LineResult {
  const n = normalizeWorkload(wIn);
  const w = { ...n, repeatedPrefixPct: clampPct(n.repeatedPrefixPct), batchSharePct: clampPct(n.batchSharePct), simplePct: clampPct(n.simplePct) };
  const provider = providerById(w.providerId);
  let tier: Tier = w.tier;
  let price = provider.tiers[tier];
  let { input, output } = cost(w, price.inputPer1M, price.outputPer1M);
  const current = input + output;
  const levers: LeverSaving[] = [];
  const step = (lever: string, note: string, fn: () => void) => {
    const before = input + output; fn();
    levers.push({ lever, saving: Math.max(0, before - (input + output)), note });
  };

  step("Downgrade tier", w.qualityRequirement === "critical" ? "Skipped: quality requirement = critical" : `${tier} → ${DOWN[tier]}`, () => {
    if (w.qualityRequirement === "critical") return;
    tier = DOWN[tier]; price = provider.tiers[tier];
    ({ input, output } = cost(w, price.inputPer1M, price.outputPer1M));
  });

  step("Route simple requests", `${w.simplePct}% to cheapest small model`, () => {
    const s = w.simplePct / 100; if (!s) return;
    const cheap = cheapestSmall().t;
    const routed = cost(w, cheap.inputPer1M, cheap.outputPer1M);
    input = input * (1 - s) + routed.input * s;
    output = output * (1 - s) + routed.output * s;
  });

  step("Prompt caching (repeated prefix)", `${w.repeatedPrefixPct}% repeated prefix cached at 90% off`, () => {
    input = input * (1 - (w.repeatedPrefixPct / 100) * 0.9);
  });

  step("Batch processing", w.latencySensitive ? "Skipped: latency-sensitive" : `${w.batchSharePct}% batch share at 50% off`, () => {
    if (w.latencySensitive) return;
    const f = 1 - (w.batchSharePct / 100) * 0.5; input *= f; output *= f;
  });

  const optimized = input + output;
  return { workload: w, current, optimized, saving: current - optimized, levers, finalTier: tier };
}

/** Brief assumption: committed-use pricing is a flat 20% off, any spend level.
 *  It is a modelling assumption to verify with the provider, not a quote. */
export const COMMIT_RATE = 0.20;
export const commitRateFor = (_monthlySpend: number) => COMMIT_RATE;
export const verdictFor = (monthlySaving: number) =>
  monthlySaving < 50
    ? "Honest answer: under $50/month saving — a paid Meterline audit is not worth it. Apply the free levers above yourself and revisit if volume grows."
    : monthlySaving > 1000
    ? "Over $1,000/month saving — worth a Meterline audit to verify prices, quality impact and committed-use terms before switching."
    : "Between $50 and $1,000/month — self-serve with the levers above; a paid audit is optional, not necessary.";

export function optimizePortfolio(workloads: Workload[]): PortfolioResult {
  const lines = workloads.map(optimizeLine);
  const current = lines.reduce((a, l) => a + l.current, 0);
  const optimizedBeforeCommit = lines.reduce((a, l) => a + l.optimized, 0);
  const commitRate = commitRateFor(optimizedBeforeCommit);
  const commitSaving = optimizedBeforeCommit * commitRate;
  const optimized = optimizedBeforeCommit - commitSaving;
  const byLever = new Map<string, number>();
  for (const l of lines) for (const lv of l.levers)
    byLever.set(lv.lever, (byLever.get(lv.lever) ?? 0) + lv.saving);
  if (commitSaving > 0) byLever.set("Committed-use (flat 20%)", commitSaving);
  const byLeverList = [...byLever.entries()]
    .map(([lever, saving]) => ({ lever, saving, note: "" }))
    .sort((a, b) => b.saving - a.saving);
  const saving = current - optimized;
  return { lines, current, optimizedBeforeCommit, commitSaving, commitRate, optimized,
    saving, savingPct: current ? saving / current * 100 : 0,
    annualCurrent: current * 12, annualOptimized: optimized * 12, annualSaving: saving * 12,
    byLever: byLeverList, top3: byLeverList.slice(0, 3), verdict: verdictFor(saving) };
}

export const money = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: n < 100 ? 2 : 0 });
