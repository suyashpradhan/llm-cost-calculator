"use client";
import { motion, AnimatePresence } from "framer-motion";
import type { LeverConfig } from "@/lib/calculator";
import type { LeverSavings } from "@/lib/calculator";
import { MODELS } from "@/lib/pricing";
import { formatMoney } from "@/lib/calculator";

interface Props {
  levers: LeverConfig;
  leverResults: LeverSavings[];
  onChange: (l: LeverConfig) => void;
}

const LEVER_ORDER: Array<keyof Pick<LeverConfig, "routing" | "caching" | "compaction" | "batching" | "outputOptimization">> = [
  "routing",
  "caching",
  "compaction",
  "batching",
  "outputOptimization",
];

const LEVER_ICONS: Record<string, string> = {
  routing: "⇄",
  caching: "⚡",
  compaction: "◈",
  batching: "⏩",
  outputOptimization: "✂",
};

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-slate-400">{label}</span>
        <span className="text-slate-200 font-mono">{format(value)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 rounded accent-cyan-500 bg-slate-700 cursor-pointer"
      />
    </div>
  );
}

export function LeversPanel({
  levers,
  leverResults,
  onChange,
}: Props) {
  const toggle = (key: keyof LeverConfig) => {
    if (typeof levers[key] === "boolean") {
      onChange({ ...levers, [key]: !levers[key] });
    }
  };

  return (
    <div className="space-y-3">
      {LEVER_ORDER.map((key) => {
        const result = leverResults.find((r) => r.key === key);
        const enabled = levers[key] as boolean;
        const saving = result?.isolatedSaving ?? 0;
        const savingPct = result?.isolatedSavingPct ?? 0;

        return (
          <motion.div
            key={key}
            layout
            className={`rounded-xl border transition-all duration-200 overflow-hidden ${
              enabled
                ? "border-cyan-600/60 bg-slate-800/70"
                : "border-slate-700/50 bg-slate-900/40"
            }`}
          >
            {/* Header row */}
            <button
              onClick={() => toggle(key)}
              className="w-full flex items-center gap-3 px-4 py-3 text-left group"
            >
              {/* Toggle */}
              <div
                className={`relative w-10 h-5 rounded-full flex-shrink-0 transition-colors ${
                  enabled ? "bg-cyan-500" : "bg-slate-700"
                }`}
              >
                <motion.div
                  animate={{ x: enabled ? 20 : 2 }}
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  className="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm"
                />
              </div>

              {/* Icon + name */}
              <span
                className={`text-base w-6 text-center flex-shrink-0 ${
                  enabled ? "text-cyan-400" : "text-slate-600"
                }`}
              >
                {LEVER_ICONS[key]}
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-sm font-semibold ${
                      enabled ? "text-slate-100" : "text-slate-500"
                    }`}
                  >
                    {result?.name ?? key}
                  </span>
                  <span
                    className={`text-xs px-1.5 py-0.5 rounded font-mono ${
                      enabled
                        ? "bg-emerald-900/50 text-emerald-400 border border-emerald-800/60"
                        : "bg-slate-800 text-slate-600 border border-slate-700"
                    }`}
                  >
                    −{savingPct.toFixed(0)}%
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {result?.description ?? ""}
                </p>
              </div>

              {/* Saving amount */}
              <div className="text-right flex-shrink-0">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${enabled}-${saving.toFixed(0)}`}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.2 }}
                    className={`text-sm font-mono font-bold ${
                      enabled ? "text-emerald-400" : "text-slate-600"
                    }`}
                  >
                    {enabled ? `−${formatMoney(saving)}` : formatMoney(saving)}
                  </motion.div>
                </AnimatePresence>
                <div className="text-xs text-slate-600">isolated</div>
              </div>
            </button>

            {/* Expanded controls */}
            <AnimatePresence initial={false}>
              {enabled && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25, ease: "easeInOut" }}
                >
                  <div className="px-4 pb-4 space-y-4 border-t border-slate-700/50">
                    {/* Per-lever controls */}
                    <div className="pt-3 space-y-3">
                      {key === "routing" && (
                        <>
                          <SliderRow
                            label="Simple requests to route"
                            value={levers.routingSimpleFraction}
                            min={0.1}
                            max={0.9}
                            step={0.05}
                            format={(v) => `${Math.round(v * 100)}%`}
                            onChange={(v) =>
                              onChange({ ...levers, routingSimpleFraction: v })
                            }
                          />
                          <div>
                            <p className="text-xs text-slate-400 mb-1">Route to</p>
                            <select
                              className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-500 font-mono"
                              value={levers.routingTargetModelId}
                              onChange={(e) =>
                                onChange({
                                  ...levers,
                                  routingTargetModelId: e.target.value,
                                })
                              }
                            >
                              {MODELS.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.name} — ${m.inputPerM}/M in
                                </option>
                              ))}
                            </select>
                          </div>
                        </>
                      )}

                      {key === "caching" && (
                        <SliderRow
                          label="Static (cacheable) input fraction"
                          value={levers.cachingStaticFraction}
                          min={0.1}
                          max={0.95}
                          step={0.05}
                          format={(v) => `${Math.round(v * 100)}%`}
                          onChange={(v) =>
                            onChange({ ...levers, cachingStaticFraction: v })
                          }
                        />
                      )}

                      {key === "compaction" && (
                        <SliderRow
                          label="History compression ratio"
                          value={levers.compactionReductionFraction}
                          min={0.1}
                          max={0.8}
                          step={0.05}
                          format={(v) => `${Math.round(v * 100)}% reduction`}
                          onChange={(v) =>
                            onChange({
                              ...levers,
                              compactionReductionFraction: v,
                            })
                          }
                        />
                      )}

                      {key === "batching" && (
                        <SliderRow
                          label="Batch-eligible call fraction"
                          value={levers.batchingEligibleFraction}
                          min={0.1}
                          max={1.0}
                          step={0.05}
                          format={(v) => `${Math.round(v * 100)}%`}
                          onChange={(v) =>
                            onChange({
                              ...levers,
                              batchingEligibleFraction: v,
                            })
                          }
                        />
                      )}

                      {key === "outputOptimization" && (
                        <SliderRow
                          label="Output token reduction"
                          value={levers.outputReductionFraction}
                          min={0.05}
                          max={0.5}
                          step={0.05}
                          format={(v) => `${Math.round(v * 100)}%`}
                          onChange={(v) =>
                            onChange({
                              ...levers,
                              outputReductionFraction: v,
                            })
                          }
                        />
                      )}
                    </div>

                    {/* Teaching note */}
                    <div className="rounded-lg bg-slate-900/60 border border-slate-800 p-3">
                      <p className="text-xs text-slate-400 leading-relaxed">
                        <span className="text-cyan-500 font-semibold">
                          How it works:{" "}
                        </span>
                        {result?.teachingNote}
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}
    </div>
  );
}
