/**
 * LLM Model Pricing
 * Current as of June 2026 (USD per million tokens)
 *
 * Sources: Anthropic pricing page, OpenAI pricing page
 * Cached prices reflect prompt caching discounts where available.
 */

export interface ModelPrice {
  id: string;
  name: string;
  provider: "Anthropic" | "OpenAI";
  tier: "fast" | "balanced" | "powerful";
  /** USD per million input tokens */
  inputPerM: number;
  /** USD per million output tokens */
  outputPerM: number;
  /** USD per million cached input tokens */
  cachedPerM: number;
  /** Rough quality score 0–100 (for routing decisions) */
  qualityScore: number;
  /** Context window in tokens */
  contextWindow: number;
}

export const MODELS: ModelPrice[] = [
  {
    id: "claude-haiku-4-5",
    name: "Claude Haiku 4.5",
    provider: "Anthropic",
    tier: "fast",
    inputPerM: 0.80,
    outputPerM: 4.00,
    cachedPerM: 0.08,
    qualityScore: 65,
    contextWindow: 200_000,
  },
  {
    id: "claude-sonnet-4-6",
    name: "Claude Sonnet 4.6",
    provider: "Anthropic",
    tier: "balanced",
    inputPerM: 3.00,
    outputPerM: 15.00,
    cachedPerM: 0.30,
    qualityScore: 85,
    contextWindow: 200_000,
  },
  {
    id: "claude-opus-4-6",
    name: "Claude Opus 4.6",
    provider: "Anthropic",
    tier: "powerful",
    inputPerM: 15.00,
    outputPerM: 75.00,
    cachedPerM: 1.50,
    qualityScore: 98,
    contextWindow: 200_000,
  },
  {
    id: "gpt-4o",
    name: "GPT-4o",
    provider: "OpenAI",
    tier: "balanced",
    inputPerM: 2.50,
    outputPerM: 10.00,
    cachedPerM: 1.25,
    qualityScore: 82,
    contextWindow: 128_000,
  },
  {
    id: "gpt-4o-mini",
    name: "GPT-4o mini",
    provider: "OpenAI",
    tier: "fast",
    inputPerM: 0.15,
    outputPerM: 0.60,
    cachedPerM: 0.075,
    qualityScore: 58,
    contextWindow: 128_000,
  },
];

export function getModel(id: string): ModelPrice {
  return MODELS.find((m) => m.id === id) ?? MODELS[1];
}
