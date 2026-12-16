import { Workload, TASK_TYPES, normalizeWorkload } from "./engine";
import { Tier } from "./providers";

export interface IntakeResult { workload: Workload; warnings: string[]; source: "parser" | "fallback" }

const num = (s: string, re: RegExp) => { const m = s.match(re); return m ? parseFloat(m[1].replace(/,/g, "")) : undefined; };
const scale = (v: number | undefined, s: string, re: RegExp) => {
  if (v === undefined) return undefined;
  const m = s.match(re); const suffix = m?.[2]?.toLowerCase();
  return v * (suffix === "m" || suffix === "million" ? 1e6 : suffix === "k" || suffix === "thousand" ? 1e3 : 1);
};

export function validateWorkload(w: Partial<Workload>): string[] {
  const e: string[] = [];
  if (!w.name?.trim()) e.push("name is required");
  if (!w.providerId) e.push("providerId is required");
  if (!["flagship", "mid", "small"].includes(w.tier ?? "")) e.push("tier must be flagship|mid|small");
  for (const k of ["monthlyRequests", "avgInputTokens", "avgOutputTokens"] as const)
    if (!(typeof w[k] === "number" && w[k]! > 0)) e.push(`${k} must be a positive number`);
  if (!(TASK_TYPES as readonly string[]).includes(w.taskType ?? "")) e.push("taskType is invalid");
  if (!["standard","high","critical"].includes(w.qualityRequirement ?? "")) e.push("qualityRequirement must be standard|high|critical");
  for (const k of ["repeatedPrefixPct", "batchSharePct", "simplePct"] as const)
    if (typeof w[k] !== "number" || w[k]! < 0 || w[k]! > 100) e.push(`${k} must be 0-100`);
  return e;
}

const FALLBACK: Workload = { id: "intake", name: "Untitled workload", providerId: "openai", tier: "flagship",
  taskType: "Other", qualityRequirement: "standard",
  monthlyRequests: 10000, avgInputTokens: 1000, avgOutputTokens: 300,
  repeatedPrefixPct: 30, batchSharePct: 20, simplePct: 40, latencySensitive: false };

/** Deterministic plain-English intake parser. No LLM call, no secret needed.
 *  The /api/intake route can later swap in an LLM behind the same schema. */
export function parseIntake(text: string): IntakeResult {
  const s = " " + text.toLowerCase() + " ";
  const warnings: string[] = [];
  const providerId =
    /claude|anthropic/.test(s) ? "anthropic" : /gemini|google/.test(s) ? "google" :
    /mistral/.test(s) ? "mistral" : /deepseek/.test(s) ? "deepseek" :
    /llama|meta/.test(s) ? "meta" : "openai";
  const tier: Tier = /small|mini|nano|haiku|flash-lite/.test(s) ? "small"
    : /mid|sonnet|flash\b/.test(s) ? "mid" : "flagship";
  const reqRe = /([\d,]+(?:\.\d+)?)\s*(k|m|thousand|million)?\s*(?:requests|calls|queries|chats|messages|users)?\s*(?:\/|per\s+)?\s*(month|mo\b)/;
  const dailyRe = /([\d,]+(?:\.\d+)?)\s*(k|m|thousand|million)?\s*(?:requests|calls|queries|chats|messages)?\s*(?:\/|per\s+)?\s*(day|daily)/;
  let monthlyRequests = scale(num(s, reqRe), s, reqRe);
  if (monthlyRequests === undefined) {
    const d = scale(num(s, dailyRe), s, dailyRe);
    if (d !== undefined) monthlyRequests = d * 30;
  }
  const avgInputTokens = num(s, /([\d,]+)\s*(?:input|prompt)\s*tokens/) ?? num(s, /([\d,]+)\s*tokens?\s*(?:in|input|prompt)/);
  const avgOutputTokens = num(s, /([\d,]+)\s*(?:output|completion|response)\s*tokens/) ?? num(s, /([\d,]+)\s*tokens?\s*(?:out|output)/);
  const pct = (kw: string) => num(s, new RegExp(`([\\d.]+)\\s*%[^.]*${kw}`)) ?? num(s, new RegExp(`${kw}[^.]*?([\\d.]+)\\s*%`));
  const nameMatch = text.trim().split(/[.,\n]/)[0].slice(0, 60);
  const w: Workload = { ...FALLBACK, id: "intake-" + Date.now(),
    name: nameMatch || FALLBACK.name, providerId, tier,
    monthlyRequests: monthlyRequests ?? FALLBACK.monthlyRequests,
    avgInputTokens: avgInputTokens ?? FALLBACK.avgInputTokens,
    avgOutputTokens: avgOutputTokens ?? FALLBACK.avgOutputTokens,
    taskType: /summar/.test(s) ? "Summarisation" : /extract|classif/.test(s) ? "Extraction / classification"
      : /code|coding/.test(s) ? "Coding" : /rag|search|retrieval/.test(s) ? "RAG / search"
      : /content|copy|blog/.test(s) ? "Content generation" : /chat|support/.test(s) ? "Support / chat" : "Other",
    qualityRequirement: /quality[- ]critical|must be perfect|no downgrade/.test(s) ? "critical"
      : /high quality|quality matters/.test(s) ? "high" : "standard",
    repeatedPrefixPct: pct("repeated prefix|prefix|cach") ?? FALLBACK.repeatedPrefixPct,
    batchSharePct: pct("batch") ?? FALLBACK.batchSharePct,
    simplePct: pct("simple|rout") ?? FALLBACK.simplePct,
    latencySensitive: /real[- ]?time|latency|instant|live chat/.test(s) };
  if (monthlyRequests === undefined) warnings.push("Monthly requests not found — used default 10,000. Please edit.");
  if (avgInputTokens === undefined) warnings.push("Input tokens not found — used default 1,000.");
  if (avgOutputTokens === undefined) warnings.push("Output tokens not found — used default 300.");
  const errors = validateWorkload(w);
  if (errors.length) return { workload: { ...FALLBACK, id: w.id }, warnings: [...warnings, ...errors], source: "fallback" };
  return { workload: w, warnings, source: warnings.length ? "fallback" : "parser" };
}
