"use client";
import { useState, useMemo } from "react";
import type { WorkloadConfig, LeverConfig } from "@/lib/calculator";
import { calculate } from "@/lib/calculator";
import { WorkloadPanel } from "@/components/WorkloadPanel";
import { LeversPanel } from "@/components/LeversPanel";
import { CostDashboard } from "@/components/CostDashboard";

const DEFAULT_WORKLOAD: WorkloadConfig = {
  callsPerMonth: 50_000,
  systemTokens: 148,
  userInputTokens: 58,
  historyTokens: 172,
  outputTokens: 147,
  primaryModelId: "claude-sonnet-4-6",
  workloadType: "chatbot",
  agentTurns: 1,
};

const DEFAULT_LEVERS: LeverConfig = {
  routing: false,
  routingSimpleFraction: 0.6,
  routingTargetModelId: "claude-haiku-4-5",
  caching: false,
  cachingStaticFraction: 0.55,
  compaction: false,
  compactionReductionFraction: 0.45,
  batching: false,
  batchingEligibleFraction: 0.7,
  outputOptimization: false,
  outputReductionFraction: 0.15,
};

export default function Home() {
  const [workload, setWorkload] = useState<WorkloadConfig>(DEFAULT_WORKLOAD);
  const [levers, setLevers] = useState<LeverConfig>(DEFAULT_LEVERS);

  const result = useMemo(() => calculate(workload, levers), [workload, levers]);
  const activeLevers = result.levers.filter((l) => l.enabled).length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Header */}
      <header className="border-b border-slate-800/60 bg-slate-950/90 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded bg-gradient-to-br from-cyan-500 to-violet-600 flex items-center justify-center text-xs font-black text-white">
                $
              </div>
              <h1 className="text-base font-bold text-slate-100 tracking-tight">
                LLM Cost Calculator
              </h1>
            </div>
            <span className="hidden sm:block text-xs text-slate-600 border-l border-slate-800 pl-4">
              Real token counts · Real 2026 pricing · Five optimization levers
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className={`w-2 h-2 rounded-full ${activeLevers > 0 ? "bg-emerald-400" : "bg-slate-600"}`} />
            {activeLevers > 0 ? `${activeLevers} lever${activeLevers !== 1 ? "s" : ""} active` : "No levers active"}
          </div>
        </div>
      </header>

      {/* Five-lever overview strip */}
      <div className="border-b border-slate-800/40 bg-gradient-to-r from-slate-950 via-slate-900/50 to-slate-950 px-6 py-5">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-5 gap-4">
            {[
              { label: "Model Routing", saving: "40–70%", icon: "⇄", color: "text-cyan-400" },
              { label: "Prompt Caching", saving: "45–90%", icon: "⚡", color: "text-yellow-400" },
              { label: "Compaction", saving: "30–60%", icon: "◈", color: "text-violet-400" },
              { label: "Batching", saving: "50%", icon: "⏩", color: "text-blue-400" },
              { label: "Output Opt.", saving: "10–20%", icon: "✂", color: "text-rose-400" },
            ].map((item) => (
              <div key={item.label} className="text-center">
                <div className={`text-xl ${item.color}`}>{item.icon}</div>
                <div className="text-xs text-slate-400 mt-1">{item.label}</div>
                <div className={`text-sm font-bold font-mono mt-0.5 ${item.color}`}>−{item.saving}</div>
              </div>
            ))}
          </div>
          <p className="text-center text-xs text-slate-600 mt-4">
            Levers stack — combined 60–80% reduction is achievable · Output tokens cost 3–5× more than input (autoregressive decode)
          </p>
        </div>
      </div>

      {/* Main layout */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-8">
          {/* Left column */}
          <div className="space-y-6">
            <div>
              <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
                <span className="w-5 h-5 rounded bg-slate-800 flex items-center justify-center text-slate-400 text-xs">1</span>
                Configure Workload
              </h2>
              <WorkloadPanel config={workload} onChange={setWorkload} />
            </div>

            {/* Pricing reference table */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Model Pricing — June 2026</p>
              <table className="w-full text-xs font-mono">
                <thead>
                  <tr className="text-slate-600 border-b border-slate-800">
                    <th className="text-left pb-2 font-normal">Model</th>
                    <th className="text-right pb-2 font-normal">In</th>
                    <th className="text-right pb-2 font-normal">Out</th>
                    <th className="text-right pb-2 font-normal">Cached</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { name: "Haiku 4.5", i: 0.80, o: 4.00, c: 0.08 },
                    { name: "Sonnet 4.6", i: 3.00, o: 15.00, c: 0.30 },
                    { name: "Opus 4.6", i: 15.00, o: 75.00, c: 1.50 },
                    { name: "GPT-4o", i: 2.50, o: 10.00, c: 1.25 },
                    { name: "4o-mini", i: 0.15, o: 0.60, c: 0.075 },
                  ].map((row) => (
                    <tr key={row.name} className="border-b border-slate-800/50 last:border-0">
                      <td className="py-1.5 text-slate-400">{row.name}</td>
                      <td className="py-1.5 text-right text-cyan-500">${row.i}</td>
                      <td className="py-1.5 text-right text-violet-400">${row.o}</td>
                      <td className="py-1.5 text-right text-emerald-600">${row.c}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-xs text-slate-700 mt-2">$/M tokens</p>
            </div>
          </div>

          {/* Right column */}
          <div className="space-y-8">
            <div>
              <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
                <span className="w-5 h-5 rounded bg-slate-800 flex items-center justify-center text-slate-400 text-xs">3</span>
                Monthly Cost Impact
              </h2>
              <CostDashboard result={result} />
            </div>

            <div>
              <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
                <span className="w-5 h-5 rounded bg-slate-800 flex items-center justify-center text-slate-400 text-xs">2</span>
                Toggle Optimization Levers
              </h2>
              <LeversPanel
                levers={levers}
                leverResults={result.levers}
                onChange={setLevers}
              />
            </div>
          </div>
        </div>
      </div>

      <footer className="border-t border-slate-800/40 mt-16 py-8 px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600">
          <span>LLM Cost Calculator · 100% client-side · No data leaves your browser</span>
          <span>Token counts: js-tiktoken cl100k_base · Pricing: June 2026</span>
        </div>
      </footer>
    </div>
  );
}
