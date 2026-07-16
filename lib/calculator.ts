/**
 * LLM Cost Calculator — five-lever savings engine
 *
 * Each lever is computed independently against the BASELINE cost,
 * then the combined "stacked" cost is computed by applying all active
 * levers together (order: routing → caching → compaction → batching → output opt).
 */

import { ModelPrice, getModel } from "./pricing";

// ---------------------------------------------------------------------------
// Workload configuration (user-controlled)
// ---------------------------------------------------------------------------

export interface WorkloadConfig {
  /** Number of LLM calls per month */
  callsPerMonth: number;

  /** Real token count for system prompt + static context (from tiktoken) */
  systemTokens: number;

  /** Real token count for per-call user input (from tiktoken) */
  userInputTokens: number;

  /** Real token count for conversation history / rolling context */
  historyTokens: number;

  /** Real token count for expected output per call (from tiktoken) */
  outputTokens: number;

  /** Primary model for baseline */
  primaryModelId: string;

  /** Workload type affects which levers apply most */
  workloadType: "chatbot" | "rag" | "agent" | "batch-processing";

  /** Agent trajectory multiplier (1x for chatbot, up to 100x for agents) */
  agentTurns: number;
}

// ---------------------------------------------------------------------------
// Lever configuration (user-toggled)
// ---------------------------------------------------------------------------

export interface LeverConfig {
  /** Route cheap requests to a smaller model */
  routing: boolean;
  /** Fraction of calls that are "simple" (routed to fast model) */
  routingSimpleFraction: number;
  /** ID of the cheaper model to route to */
  routingTargetModelId: string;

  /** Cache system prompt / static context */
  caching: boolean;
  /** Fraction of input tokens that are static (cacheable) */
  cachingStaticFraction: number;

  /** Compress/summarize rolling context before each call */
  compaction: boolean;
  /** Estimated token reduction in history after compaction */
  compactionReductionFraction: number;

  /** Move non-urgent calls to async batch API (50% off) */
  batching: boolean;
  /** Fraction of calls eligible for batch */
  batchingEligibleFraction: number;

  /** Constrained decoding / structured outputs / shorter prompts */
  outputOptimization: boolean;
  /** Estimated output token reduction */
  outputReductionFraction: number;
}

// ---------------------------------------------------------------------------
// Result shapes
// ---------------------------------------------------------------------------

export interface CostBreakdown {
  inputCost: number;
  outputCost: number;
  totalCost: number;
  totalTokens: number;
  inputTokensPerCall: number;
  outputTokensPerCall: number;
}

export interface LeverSavings {
  name: string;
  key: keyof LeverConfig;
  enabled: boolean;
  /** Cost if ONLY this lever were applied (vs baseline) */
  isolatedSaving: number;
  isolatedSavingPct: number;
  description: string;
  teachingNote: string;
}

export interface CalcResult {
  baseline: CostBreakdown;
  optimized: CostBreakdown;
  totalSaving: number;
  totalSavingPct: number;
  levers: LeverSavings[];
  agentMultiplierWarning: string | null;
}

// ---------------------------------------------------------------------------
// Core helpers
// ---------------------------------------------------------------------------

function costForTokens(
  inputTokens: number,
  outputTokens: number,
  model: ModelPrice,
  cachedInputTokens = 0,
): CostBreakdown {
  const uncachedInput = inputTokens - cachedInputTokens;
  const inputCost =
    (uncachedInput / 1_000_000) * model.inputPerM +
    (cachedInputTokens / 1_000_000) * model.cachedPerM;
  const outputCost = (outputTokens / 1_000_000) * model.outputPerM;
  return {
    inputCost,
    outputCost,
    totalCost: inputCost + outputCost,
    totalTokens: inputTokens + outputTokens,
    inputTokensPerCall: inputTokens,
    outputTokensPerCall: outputTokens,
  };
}

// ---------------------------------------------------------------------------
// Main calculator
// ---------------------------------------------------------------------------

export function calculate(
  workload: WorkloadConfig,
  levers: LeverConfig,
): CalcResult {
  const primaryModel = getModel(workload.primaryModelId);
  const calls = workload.callsPerMonth * workload.agentTurns;

  // --- Baseline ---
  const baseInputPerCall =
    workload.systemTokens + workload.userInputTokens + workload.historyTokens;
  const baseOutputPerCall = workload.outputTokens;

  const basePerCall = costForTokens(
    baseInputPerCall,
    baseOutputPerCall,
    primaryModel,
  );
  const baseline: CostBreakdown = {
    ...basePerCall,
    inputCost: basePerCall.inputCost * calls,
    outputCost: basePerCall.outputCost * calls,
    totalCost: basePerCall.totalCost * calls,
    totalTokens: basePerCall.totalTokens * calls,
  };

  // --- Per-lever isolated savings ---

  // LEVER 1: Routing
  const routingModel = getModel(levers.routingTargetModelId);
  const routingSimpleCalls = Math.round(calls * levers.routingSimpleFraction);
  const routingComplexCalls = calls - routingSimpleCalls;
  const routingCostIsolated =
    costForTokens(baseInputPerCall, baseOutputPerCall, routingModel).totalCost *
      routingSimpleCalls +
    costForTokens(baseInputPerCall, baseOutputPerCall, primaryModel)
      .totalCost *
      routingComplexCalls;
  const routingIsolatedSaving = baseline.totalCost - routingCostIsolated;

  // LEVER 2: Caching
  const cachingStaticTokens = Math.round(
    baseInputPerCall * levers.cachingStaticFraction,
  );
  const cachingCostIsolated =
    costForTokens(
      baseInputPerCall,
      baseOutputPerCall,
      primaryModel,
      cachingStaticTokens,
    ).totalCost * calls;
  const cachingIsolatedSaving = baseline.totalCost - cachingCostIsolated;

  // LEVER 3: Compaction
  const compactedHistory = Math.round(
    workload.historyTokens * (1 - levers.compactionReductionFraction),
  );
  const compactedInputPerCall =
    workload.systemTokens + workload.userInputTokens + compactedHistory;
  const compactionCostIsolated =
    costForTokens(compactedInputPerCall, baseOutputPerCall, primaryModel)
      .totalCost * calls;
  const compactionIsolatedSaving = baseline.totalCost - compactionCostIsolated;

  // LEVER 4: Batching (50% off via async batch APIs)
  const BATCH_DISCOUNT = 0.5;
  const batchEligibleCalls = Math.round(calls * levers.batchingEligibleFraction);
  const batchNonEligibleCalls = calls - batchEligibleCalls;
  const batchingCostIsolated =
    costForTokens(baseInputPerCall, baseOutputPerCall, primaryModel).totalCost *
      batchEligibleCalls *
      BATCH_DISCOUNT +
    costForTokens(baseInputPerCall, baseOutputPerCall, primaryModel).totalCost *
      batchNonEligibleCalls;
  const batchingIsolatedSaving = baseline.totalCost - batchingCostIsolated;

  // LEVER 5: Output optimization
  const optimizedOutput = Math.round(
    baseOutputPerCall * (1 - levers.outputReductionFraction),
  );
  const outputCostIsolated =
    costForTokens(baseInputPerCall, optimizedOutput, primaryModel).totalCost *
    calls;
  const outputIsolatedSaving = baseline.totalCost - outputCostIsolated;

  // --- Stacked (all active levers together) ---
  // Build effective parameters by composing active levers
  let effectiveInputPerCall = baseInputPerCall;
  let effectiveOutputPerCall = baseOutputPerCall;
  let effectiveCachedTokens = 0;
  let effectiveCalls = calls;
  let batchMultiplier = 1.0; // for batch discount

  // Apply compaction to history
  if (levers.compaction) {
    const newHistory = Math.round(
      workload.historyTokens * (1 - levers.compactionReductionFraction),
    );
    effectiveInputPerCall =
      workload.systemTokens + workload.userInputTokens + newHistory;
  }

  // Apply caching
  if (levers.caching) {
    effectiveCachedTokens = Math.round(
      effectiveInputPerCall * levers.cachingStaticFraction,
    );
  }

  // Apply output optimization
  if (levers.outputOptimization) {
    effectiveOutputPerCall = Math.round(
      effectiveOutputPerCall * (1 - levers.outputReductionFraction),
    );
  }

  // Apply batching
  if (levers.batching) {
    const batchEligFraction = levers.batchingEligibleFraction;
    batchMultiplier = batchEligFraction * BATCH_DISCOUNT + (1 - batchEligFraction);
  }

  // Apply routing (split between two models)
  let optimizedTotalCost: number;
  if (levers.routing) {
    const simpleFrac = levers.routingSimpleFraction;
    const simpleCost =
      costForTokens(
        effectiveInputPerCall,
        effectiveOutputPerCall,
        routingModel,
        effectiveCachedTokens,
      ).totalCost *
      effectiveCalls *
      simpleFrac *
      batchMultiplier;
    const complexCost =
      costForTokens(
        effectiveInputPerCall,
        effectiveOutputPerCall,
        primaryModel,
        effectiveCachedTokens,
      ).totalCost *
      effectiveCalls *
      (1 - simpleFrac) *
      batchMultiplier;
    optimizedTotalCost = simpleCost + complexCost;
  } else {
    optimizedTotalCost =
      costForTokens(
        effectiveInputPerCall,
        effectiveOutputPerCall,
        primaryModel,
        effectiveCachedTokens,
      ).totalCost *
      effectiveCalls *
      batchMultiplier;
  }

  // Build optimized breakdown object for display
  const optimizedInputCostPerCall = costForTokens(
    effectiveInputPerCall,
    effectiveOutputPerCall,
    primaryModel,
    effectiveCachedTokens,
  ).inputCost;
  const optimizedOutputCostPerCall = costForTokens(
    effectiveInputPerCall,
    effectiveOutputPerCall,
    primaryModel,
    effectiveCachedTokens,
  ).outputCost;

  const optimized: CostBreakdown = {
    inputCost: (optimizedInputCostPerCall * effectiveCalls * batchMultiplier),
    outputCost: (optimizedOutputCostPerCall * effectiveCalls * batchMultiplier),
    totalCost: optimizedTotalCost,
    totalTokens:
      (effectiveInputPerCall + effectiveOutputPerCall) * effectiveCalls,
    inputTokensPerCall: effectiveInputPerCall,
    outputTokensPerCall: effectiveOutputPerCall,
  };

  // --- Agent multiplier warning ---
  let agentMultiplierWarning: string | null = null;
  if (workload.agentTurns > 5) {
    agentMultiplierWarning = `Agent trajectory ×${workload.agentTurns} — each user request triggers ${workload.agentTurns} LLM calls. At scale this is a ${workload.agentTurns}× cost multiplier vs. a single-turn chatbot. Optimizing agent loop design has the highest ROI.`;
  }

  const totalSaving = baseline.totalCost - optimizedTotalCost;
  const totalSavingPct =
    baseline.totalCost > 0 ? (totalSaving / baseline.totalCost) * 100 : 0;

  const leverResults: LeverSavings[] = [
    {
      name: "Model Routing",
      key: "routing",
      enabled: levers.routing,
      isolatedSaving: routingIsolatedSaving,
      isolatedSavingPct:
        baseline.totalCost > 0
          ? (routingIsolatedSaving / baseline.totalCost) * 100
          : 0,
      description: `Route ${Math.round(levers.routingSimpleFraction * 100)}% of simple requests to ${routingModel.name} (${Math.round((1 - routingModel.inputPerM / primaryModel.inputPerM) * 100)}× cheaper input)`,
      teachingNote:
        "Not every call needs your most powerful model. A classifier scores each request first, routing it to the cheapest model that can handle it. Requires eval gating to validate quality degradation is acceptable.",
    },
    {
      name: "Prompt Caching",
      key: "caching",
      enabled: levers.caching,
      isolatedSaving: cachingIsolatedSaving,
      isolatedSavingPct:
        baseline.totalCost > 0
          ? (cachingIsolatedSaving / baseline.totalCost) * 100
          : 0,
      description: `Cache ${Math.round(levers.cachingStaticFraction * 100)}% of input tokens (system prompt + static context) at ${primaryModel.cachedPerM}$/M vs ${primaryModel.inputPerM}$/M`,
      teachingNote:
        "Cached tokens are read from KV storage instead of re-processed. The provider charges ~90% less for cached reads. Works best when your system prompt or RAG context is identical across many calls.",
    },
    {
      name: "Context Compaction",
      key: "compaction",
      enabled: levers.compaction,
      isolatedSaving: compactionIsolatedSaving,
      isolatedSavingPct:
        baseline.totalCost > 0
          ? (compactionIsolatedSaving / baseline.totalCost) * 100
          : 0,
      description: `Compress rolling history by ${Math.round(levers.compactionReductionFraction * 100)}% (${workload.historyTokens.toLocaleString()} → ${compactedHistory.toLocaleString()} tokens/call)`,
      teachingNote:
        "As conversations grow, context costs compound every turn. Summarize or prune older turns before they reach the model. Structured summaries preserve semantics at 30-70% of the original token count.",
    },
    {
      name: "Async Batching",
      key: "batching",
      enabled: levers.batching,
      isolatedSaving: batchingIsolatedSaving,
      isolatedSavingPct:
        baseline.totalCost > 0
          ? (batchingIsolatedSaving / baseline.totalCost) * 100
          : 0,
      description: `Send ${Math.round(levers.batchingEligibleFraction * 100)}% of calls via async batch API — providers charge 50% of real-time price for queued work`,
      teachingNote:
        "Batch APIs accept jobs with an SLA of minutes/hours instead of milliseconds. Providers fill idle GPU capacity with batch work at half price. Ideal for nightly reports, bulk embeddings, and offline eval runs.",
    },
    {
      name: "Output Optimization",
      key: "outputOptimization",
      enabled: levers.outputOptimization,
      isolatedSaving: outputIsolatedSaving,
      isolatedSavingPct:
        baseline.totalCost > 0
          ? (outputIsolatedSaving / baseline.totalCost) * 100
          : 0,
      description: `Reduce output by ${Math.round(levers.outputReductionFraction * 100)}% via constrained decoding, structured JSON, and tighter prompts (${baseOutputPerCall} → ${optimizedOutput} tokens/call)`,
      teachingNote:
        "Output tokens cost 3-5× more than input tokens because each token requires a full forward pass through the model. Structured outputs (JSON schema, grammar-constrained), explicit length limits, and chain-of-thought-free prompts all reduce decode cost.",
    },
  ];

  return {
    baseline,
    optimized,
    totalSaving,
    totalSavingPct,
    levers: leverResults,
    agentMultiplierWarning,
  };
}

export function formatMoney(usd: number): string {
  if (usd >= 10_000) return `$${(usd / 1000).toFixed(1)}k`;
  if (usd >= 1_000) return `$${usd.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  if (usd >= 100) return `$${usd.toFixed(0)}`;
  if (usd >= 1) return `$${usd.toFixed(2)}`;
  return `$${usd.toFixed(4)}`;
}

export function formatTokens(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return `${n}`;
}
