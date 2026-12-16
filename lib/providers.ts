export type Tier = "flagship" | "mid" | "small";
export interface TierPrice { model: string; inputPer1M: number; outputPer1M: number }
export interface Provider { id: string; name: string; tiers: Record<Tier, TierPrice>; pricingUrl: string }

// Illustrative list prices (USD per 1M tokens) for modelling only.
// VERIFY against each provider's official pricing page before quoting a customer.
// See PRICING_SOURCES.md.
export const PROVIDERS: Provider[] = [
  { id: "openai", name: "OpenAI", pricingUrl: "https://openai.com/api/pricing/", tiers: {
    flagship: { model: "GPT flagship class", inputPer1M: 2.5, outputPer1M: 10 },
    mid: { model: "GPT mid class", inputPer1M: 0.4, outputPer1M: 1.6 },
    small: { model: "GPT small class", inputPer1M: 0.15, outputPer1M: 0.6 } } },
  { id: "anthropic", name: "Anthropic", pricingUrl: "https://www.anthropic.com/pricing", tiers: {
    flagship: { model: "Claude flagship class", inputPer1M: 3, outputPer1M: 15 },
    mid: { model: "Claude mid class", inputPer1M: 1, outputPer1M: 5 },
    small: { model: "Claude small class", inputPer1M: 0.25, outputPer1M: 1.25 } } },
  { id: "google", name: "Google Gemini", pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing", tiers: {
    flagship: { model: "Gemini flagship class", inputPer1M: 1.25, outputPer1M: 10 },
    mid: { model: "Gemini mid class", inputPer1M: 0.3, outputPer1M: 2.5 },
    small: { model: "Gemini small class", inputPer1M: 0.1, outputPer1M: 0.4 } } },
  { id: "mistral", name: "Mistral AI", pricingUrl: "https://mistral.ai/pricing", tiers: {
    flagship: { model: "Mistral flagship class", inputPer1M: 2, outputPer1M: 6 },
    mid: { model: "Mistral mid class", inputPer1M: 0.4, outputPer1M: 2 },
    small: { model: "Mistral small class", inputPer1M: 0.1, outputPer1M: 0.3 } } },
  { id: "deepseek", name: "DeepSeek", pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing", tiers: {
    flagship: { model: "DeepSeek flagship class", inputPer1M: 0.55, outputPer1M: 2.19 },
    mid: { model: "DeepSeek mid class", inputPer1M: 0.27, outputPer1M: 1.1 },
    small: { model: "DeepSeek small class", inputPer1M: 0.14, outputPer1M: 0.28 } } },
  { id: "meta", name: "Meta Llama (hosted)", pricingUrl: "https://www.llama.com/", tiers: {
    flagship: { model: "Llama flagship class (hosted)", inputPer1M: 0.9, outputPer1M: 0.9 },
    mid: { model: "Llama mid class (hosted)", inputPer1M: 0.35, outputPer1M: 0.35 },
    small: { model: "Llama small class (hosted)", inputPer1M: 0.1, outputPer1M: 0.1 } } },
];
export const providerById = (id: string) => PROVIDERS.find(p => p.id === id) ?? PROVIDERS[0];
export const cheapestSmall = () =>
  PROVIDERS.map(p => ({ p, t: p.tiers.small }))
    .sort((a, b) => (a.t.inputPer1M + a.t.outputPer1M) - (b.t.inputPer1M + b.t.outputPer1M))[0];
