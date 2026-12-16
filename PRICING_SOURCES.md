# Pricing Sources — VERIFY BEFORE QUOTING
Prices in `lib/providers.ts` are illustrative list-price approximations for
modelling. They are NOT verified live quotes. Before showing numbers to a
customer, check each provider's official pricing page and update the table:
- OpenAI: https://openai.com/api/pricing/
- Anthropic: https://www.anthropic.com/pricing
- Google Gemini: https://ai.google.dev/gemini-api/docs/pricing
- Mistral AI: https://mistral.ai/pricing
- DeepSeek: https://api-docs.deepseek.com/quick_start/pricing
- Meta Llama: https://www.llama.com/ (hosted prices vary by host; verify with the actual host)
Also verify per-provider cache and batch discount terms on those pages;
the engine assumes cached input at 10% and batch at 50% as modelling defaults.
