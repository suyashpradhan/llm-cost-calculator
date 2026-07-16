"use client";
import { motion, AnimatePresence } from "framer-motion";
import type { CalcResult } from "@/lib/calculator";
import { formatMoney } from "@/lib/calculator";
import { AnimatedNumber } from "./AnimatedNumber";

interface Props {
  result: CalcResult;
}

function Bar({ pct, color }: { pct: number; color: string }) {
  return (
    <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
      <motion.div
        className={`h-full rounded-full ${color}`}
        initial={{ width: 0 }}
        animate={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
        transition={{ duration: 0.6, ease: "easeOut" }}
      />
    </div>
  );
}

export function CostDashboard({ result }: Props) {
  const { baseline, optimized, totalSaving, totalSavingPct, levers, agentMultiplierWarning } = result;

  const enabledLevers = levers.filter((l) => l.enabled);
  const inputPct =
    baseline.totalCost > 0
      ? (baseline.inputCost / baseline.totalCost) * 100
      : 0;
  const outputPct = 100 - inputPct;
  const optimInputPct =
    optimized.totalCost > 0
      ? (optimized.inputCost / optimized.totalCost) * 100
      : 0;

  return (
    <div className="space-y-5">
      {/* Agent warning */}
      <AnimatePresence>
        {agentMultiplierWarning && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="rounded-xl border border-amber-600/60 bg-amber-900/20 p-4"
          >
            <div className="flex gap-3">
              <span className="text-amber-400 text-lg flex-shrink-0">⚠</span>
              <p className="text-xs text-amber-300 leading-relaxed">
                {agentMultiplierWarning}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main bill comparison */}
      <div className="grid grid-cols-2 gap-4">
        {/* Baseline */}
        <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-5">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-3">
            Baseline Monthly Cost
          </p>
          <div className="text-3xl font-bold font-mono text-slate-200 mb-1">
            <AnimatedNumber
              value={baseline.totalCost}
              format={(v) => formatMoney(v)}
            />
          </div>
          <p className="text-xs text-slate-500 mb-4">
            {(result.baseline.totalTokens / 1_000_000).toFixed(1)}M tokens/mo
          </p>
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Input</span>
              <span className="text-cyan-400 font-mono">{formatMoney(baseline.inputCost)}</span>
            </div>
            <Bar pct={inputPct} color="bg-cyan-600" />
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Output</span>
              <span className="text-violet-400 font-mono">{formatMoney(baseline.outputCost)}</span>
            </div>
            <Bar pct={outputPct} color="bg-violet-600" />
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Output is{" "}
              <span className="text-violet-400">
                {baseline.inputCost > 0
                  ? (baseline.outputCost / baseline.inputCost).toFixed(1)
                  : "—"}×
              </span>{" "}
              of input cost (the autoregressive decode tax)
            </p>
          </div>
        </div>

        {/* Optimized */}
        <div
          className={`rounded-xl border p-5 transition-all duration-300 ${
            enabledLevers.length > 0
              ? "border-emerald-600/60 bg-emerald-900/10"
              : "border-slate-700 bg-slate-900/60"
          }`}
        >
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-3">
            Optimized Monthly Cost
          </p>
          <div
            className={`text-3xl font-bold font-mono mb-1 ${
              enabledLevers.length > 0 ? "text-emerald-300" : "text-slate-200"
            }`}
          >
            <AnimatedNumber
              value={optimized.totalCost}
              format={(v) => formatMoney(v)}
            />
          </div>
          <p className="text-xs text-slate-500 mb-4">
            {enabledLevers.length} lever{enabledLevers.length !== 1 ? "s" : ""} active
          </p>
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Input</span>
              <span className="text-cyan-400 font-mono">{formatMoney(optimized.inputCost)}</span>
            </div>
            <Bar pct={optimInputPct} color="bg-cyan-600" />
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Output</span>
              <span className="text-violet-400 font-mono">{formatMoney(optimized.outputCost)}</span>
            </div>
            <Bar pct={100 - optimInputPct} color="bg-violet-600" />
            {enabledLevers.length > 1 && (
              <p className="text-xs text-emerald-600 mt-2 leading-relaxed">
                Levers stack — combined savings exceed individual lever totals
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Savings hero */}
      <AnimatePresence>
        {totalSaving > 0 && (
          <motion.div
            key="savings-hero"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.3 }}
            className="rounded-xl border border-emerald-600/40 bg-gradient-to-r from-emerald-950/60 to-slate-900/60 p-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-emerald-600 uppercase tracking-wider mb-1">
                  Total Monthly Savings
                </p>
                <div className="flex items-baseline gap-3">
                  <span className="text-4xl font-bold font-mono text-emerald-300">
                    <AnimatedNumber
                      value={totalSaving}
                      format={(v) => formatMoney(v)}
                      duration={0.8}
                    />
                  </span>
                  <span className="text-xl font-semibold text-emerald-500">
                    <AnimatedNumber
                      value={totalSavingPct}
                      format={(v) => `−${v.toFixed(0)}%`}
                      duration={0.8}
                    />
                  </span>
                </div>
                <p className="text-xs text-emerald-700 mt-1">
                  <AnimatedNumber
                    value={totalSaving * 12}
                    format={(v) => `${formatMoney(v)} annualized`}
                  />
                </p>
              </div>
              <div className="text-right">
                <div className="text-5xl font-black text-emerald-900 select-none">
                  ↘
                </div>
              </div>
            </div>

            {/* Lever breakdown mini-bars */}
            <div className="mt-4 space-y-2 border-t border-emerald-900/60 pt-4">
              <p className="text-xs text-emerald-700 uppercase tracking-wider mb-2">
                Per-lever isolated savings
              </p>
              {levers.map((lever) => (
                <div key={lever.key} className="flex items-center gap-3">
                  <div
                    className={`w-2 h-2 rounded-full flex-shrink-0 ${
                      lever.enabled ? "bg-emerald-400" : "bg-slate-700"
                    }`}
                  />
                  <span
                    className={`text-xs w-32 flex-shrink-0 ${
                      lever.enabled ? "text-slate-300" : "text-slate-600"
                    }`}
                  >
                    {lever.name}
                  </span>
                  <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full ${
                        lever.enabled ? "bg-emerald-500" : "bg-slate-700"
                      }`}
                      animate={{
                        width: `${Math.max(0, lever.isolatedSavingPct)}%`,
                      }}
                      transition={{ duration: 0.6, ease: "easeOut" }}
                    />
                  </div>
                  <span
                    className={`text-xs font-mono w-16 text-right flex-shrink-0 ${
                      lever.enabled ? "text-emerald-400" : "text-slate-600"
                    }`}
                  >
                    −{lever.isolatedSavingPct.toFixed(0)}%
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Eval gate reminder */}
      <div className="rounded-xl border border-slate-700/50 bg-slate-900/30 p-4">
        <div className="flex gap-3 items-start">
          <span className="text-amber-500 text-sm">🔬</span>
          <div>
            <p className="text-xs font-semibold text-slate-300 mb-1">
              Every optimization needs eval gating before shipping
            </p>
            <p className="text-xs text-slate-500 leading-relaxed">
              Routing to a cheaper model, compacting history, or constraining outputs all change behavior.
              Run your eval suite before and after each lever to verify quality is preserved.
              Cost savings that break accuracy aren't savings — they're technical debt.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
