"use client";
import { useState, useEffect } from "react";
import type { WorkloadConfig } from "@/lib/calculator";
import { MODELS } from "@/lib/pricing";
import { formatTokens } from "@/lib/calculator";
import { useTiktoken } from "@/hooks/useTiktoken";

interface Props {
  config: WorkloadConfig;
  onChange: (c: WorkloadConfig) => void;
}

// Example text snippets for auto-counting
const SYSTEM_PROMPT_EXAMPLE = `You are a helpful customer support assistant for Acme Corp. Your role is to assist users with account questions, billing inquiries, and technical troubleshooting. Always be professional and concise. If you cannot solve an issue, escalate to a human agent. Never share sensitive account data without verification. You have access to the user's account history and recent orders.`;

const USER_INPUT_EXAMPLE = `I've been having trouble with my subscription renewal. The payment failed twice last week even though my card details are correct. Can you help me figure out what's happening and process the renewal manually if possible?`;

const HISTORY_EXAMPLE = `User: Hi, I need help with my account.\nAssistant: Hello! I'd be happy to help. What's the issue?\nUser: My billing isn't working.\nAssistant: Let me look into that for you. Can you tell me which payment method you're using?\nUser: Visa ending in 4242.\nAssistant: I can see your card on file. Let me check the transaction log.\nUser: It failed twice already this week.\nAssistant: I see the failed attempts. The error code suggests a temporary bank-side decline.`;

const OUTPUT_EXAMPLE = `I can see the two failed payment attempts from this week. The error code 05 indicates a soft decline from your bank — this is typically temporary and not related to your card details in our system. Here's what I recommend:\n\n1. Contact your bank to authorize recurring charges from Acme Corp\n2. Once cleared, I can manually trigger the renewal\n3. Your subscription will remain active for 7 more days while we resolve this\n\nWould you like me to send you a confirmation email with these steps?`;

const PRESET_WORKLOADS = {
  chatbot: {
    label: "Customer Support Chatbot",
    callsPerMonth: 50_000,
    agentTurns: 1,
    system: SYSTEM_PROMPT_EXAMPLE,
    user: USER_INPUT_EXAMPLE,
    history: HISTORY_EXAMPLE,
    output: OUTPUT_EXAMPLE,
  },
  rag: {
    label: "RAG Knowledge Base",
    callsPerMonth: 20_000,
    agentTurns: 2,
    system:
      "You are a research assistant. Answer questions using the provided document excerpts. Cite sources precisely. If the answer is not in the documents, say so explicitly. Be thorough but concise.",
    user: "What are the key performance metrics mentioned in the Q3 earnings report, and how do they compare to analyst expectations?",
    history:
      "User: Tell me about revenue trends.\nAssistant: Based on the documents, Q3 revenue grew 18% YoY to $4.2B, driven primarily by cloud services.\nUser: What about margins?\nAssistant: Gross margin expanded 2.3pp to 68.1%, reflecting favorable mix shift toward higher-margin SaaS products.",
    output:
      "Based on the Q3 earnings documents provided:\n\n**Key metrics:**\n- Revenue: $4.2B (+18% YoY) vs. consensus estimate of $4.05B ✓\n- Gross margin: 68.1% (+2.3pp) vs. consensus of 66.8% ✓\n- Operating income: $890M vs. estimate of $850M ✓\n- EPS: $1.42 vs. consensus $1.35 ✓\n\nAll four key metrics beat analyst expectations, with the revenue beat being most significant at 3.7% above consensus. [Sources: Q3-Earnings-Release.pdf, Analyst-Consensus-Report.pdf]",
  },
  agent: {
    label: "Autonomous Agent (Code Assistant)",
    callsPerMonth: 5_000,
    agentTurns: 15,
    system:
      "You are a senior software engineer. You have access to tools: read_file, write_file, run_tests, search_codebase, git_commit. Complete coding tasks autonomously. Plan first, then execute step by step. Verify your work by running tests.",
    user: "Refactor the authentication module to use JWT tokens instead of sessions. Ensure all tests pass and update the API documentation.",
    history:
      "Tool: read_file('auth/session.py') → [file contents]\nTool: search_codebase('session_required') → 14 matches\nTool: read_file('tests/test_auth.py') → [test contents]\nAssistant: I've mapped all session usages. Planning refactor in 4 phases.",
    output:
      "Phase 1 complete: Created jwt_auth.py with RS256 signing. Phase 2: Updating 14 route decorators. Phase 3: Migrating test fixtures. Running test suite now.\n\nTest results: 47/47 passing ✓\nUpdated API docs in docs/auth.md\nCommitted as: 'feat: migrate auth to JWT (RS256)'\n\nAll changes verified. The migration is complete with zero test regressions.",
  },
  "batch-processing": {
    label: "Nightly Batch Processing",
    callsPerMonth: 500_000,
    agentTurns: 1,
    system:
      "You are a document classifier. Analyze the provided text and output a structured JSON classification with: category (one of: invoice, contract, receipt, report, other), confidence (0-1), key_fields (list of extracted entities), summary (max 2 sentences).",
    user: "INVOICE #INV-2024-8821\nDate: November 15, 2024\nVendor: TechSupply Co.\nItems: 50x USB-C cables @ $12.99, 10x Laptop stands @ $89.99\nSubtotal: $1,549.40\nTax (8.5%): $131.70\nTotal: $1,681.10\nPayment due: December 15, 2024",
    history: "",
    output:
      '{"category":"invoice","confidence":0.99,"key_fields":{"vendor":"TechSupply Co.","invoice_number":"INV-2024-8821","date":"2024-11-15","total":1681.10,"due_date":"2024-12-15","line_items":[{"description":"USB-C cables","quantity":50,"unit_price":12.99},{"description":"Laptop stands","quantity":10,"unit_price":89.99}]},"summary":"Vendor invoice from TechSupply Co. for office equipment totaling $1,681.10, due December 15, 2024."}',
  },
} as const;

type PresetKey = keyof typeof PRESET_WORKLOADS;

export function WorkloadPanel({ config, onChange }: Props) {
  const { ready, countTokens } = useTiktoken();

  const [texts, setTexts] = useState({
    system: SYSTEM_PROMPT_EXAMPLE,
    user: USER_INPUT_EXAMPLE,
    history: HISTORY_EXAMPLE,
    output: OUTPUT_EXAMPLE,
  });

  const [preset, setPreset] = useState<PresetKey>("chatbot");
  const [showTextInputs, setShowTextInputs] = useState(false);

  // Recount whenever tiktoken loads or texts change
  useEffect(() => {
    const systemTokens = countTokens(texts.system);
    const userInputTokens = countTokens(texts.user);
    const historyTokens = countTokens(texts.history);
    const outputTokens = countTokens(texts.output);
    onChange({
      ...config,
      systemTokens,
      userInputTokens,
      historyTokens,
      outputTokens,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texts, ready]);

  function applyPreset(key: PresetKey) {
    setPreset(key);
    const p = PRESET_WORKLOADS[key];
    const newTexts = {
      system: p.system,
      user: p.user,
      history: p.history,
      output: p.output,
    };
    setTexts(newTexts);
    onChange({
      ...config,
      callsPerMonth: p.callsPerMonth,
      agentTurns: p.agentTurns,
      workloadType: key,
      systemTokens: countTokens(p.system),
      userInputTokens: countTokens(p.user),
      historyTokens: countTokens(p.history),
      outputTokens: countTokens(p.output),
    });
  }

  const inputStyle =
    "w-full bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm text-slate-100 focus:outline-none focus:border-cyan-500 font-mono";
  const labelStyle = "text-xs font-medium text-slate-400 uppercase tracking-wider mb-1 block";

  const totalInputTokens =
    config.systemTokens + config.userInputTokens + config.historyTokens;

  return (
    <div className="space-y-6">
      {/* Tiktoken status */}
      <div className="flex items-center gap-2 text-xs">
        <span
          className={`w-2 h-2 rounded-full ${ready ? "bg-green-400" : "bg-amber-400 animate-pulse"}`}
        />
        <span className={ready ? "text-green-400" : "text-amber-400"}>
          {ready ? "tiktoken cl100k_base loaded — real token counts" : "Loading tiktoken…"}
        </span>
      </div>

      {/* Preset selector */}
      <div>
        <label className={labelStyle}>Workload Preset</label>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(PRESET_WORKLOADS) as PresetKey[]).map((k) => (
            <button
              key={k}
              onClick={() => applyPreset(k)}
              className={`text-left px-3 py-2 rounded text-xs border transition-all ${
                preset === k
                  ? "border-cyan-500 bg-cyan-900/30 text-cyan-300"
                  : "border-slate-700 bg-slate-800/50 text-slate-400 hover:border-slate-500 hover:text-slate-300"
              }`}
            >
              {PRESET_WORKLOADS[k].label}
            </button>
          ))}
        </div>
      </div>

      {/* Scale controls */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelStyle}>Calls / Month</label>
          <input
            type="number"
            className={inputStyle}
            value={config.callsPerMonth}
            min={100}
            max={10_000_000}
            step={1000}
            onChange={(e) =>
              onChange({ ...config, callsPerMonth: Number(e.target.value) })
            }
          />
        </div>
        <div>
          <label className={labelStyle}>
            Agent Turns
            <span className="ml-1 text-slate-500 normal-case font-normal">
              (×multiplier)
            </span>
          </label>
          <input
            type="number"
            className={inputStyle}
            value={config.agentTurns}
            min={1}
            max={100}
            onChange={(e) =>
              onChange({ ...config, agentTurns: Number(e.target.value) })
            }
          />
          {config.agentTurns > 1 && (
            <p className="text-xs text-amber-400 mt-1">
              ⚠ {config.agentTurns}× call multiplier — agent loops compound all costs
            </p>
          )}
        </div>
      </div>

      {/* Primary model */}
      <div>
        <label className={labelStyle}>Primary Model</label>
        <select
          className={inputStyle}
          value={config.primaryModelId}
          onChange={(e) =>
            onChange({ ...config, primaryModelId: e.target.value })
          }
        >
          {MODELS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name} — in ${m.inputPerM}/M · out ${m.outputPerM}/M
            </option>
          ))}
        </select>
      </div>

      {/* Token breakdown (read-only) */}
      <div className="rounded-lg border border-slate-700 bg-slate-900/60 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
            Token Breakdown
          </span>
          <button
            onClick={() => setShowTextInputs((v) => !v)}
            className="text-xs text-cyan-500 hover:text-cyan-400 underline"
          >
            {showTextInputs ? "Hide editor" : "Edit text"}
          </button>
        </div>

        {showTextInputs && (
          <div className="space-y-3 pt-2 border-t border-slate-800">
            {(
              [
                ["system", "System Prompt"],
                ["user", "User Input (per call)"],
                ["history", "Conversation History"],
                ["output", "Expected Output"],
              ] as [keyof typeof texts, string][]
            ).map(([key, label]) => (
              <div key={key}>
                <label className={labelStyle}>{label}</label>
                <textarea
                  className={`${inputStyle} h-20 resize-y text-xs`}
                  value={texts[key]}
                  onChange={(e) =>
                    setTexts((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                />
              </div>
            ))}
          </div>
        )}

        <div className="space-y-2">
          {[
            ["System Prompt", config.systemTokens, "slate-400"],
            ["User Input", config.userInputTokens, "slate-400"],
            ["History", config.historyTokens, "slate-400"],
            ["TOTAL INPUT", totalInputTokens, "cyan-400"],
            ["Output", config.outputTokens, "violet-400"],
          ].map(([label, tokens, color]) => (
            <div key={label as string} className="flex justify-between items-center">
              <span className={`text-xs text-${color as string}`}>{label as string}</span>
              <span className={`font-mono text-xs text-${color as string}`}>
                {formatTokens(tokens as number)} tok
              </span>
            </div>
          ))}
        </div>

        {/* Output vs input ratio callout */}
        {config.outputTokens > 0 && totalInputTokens > 0 && (
          <div className="pt-2 border-t border-slate-800">
            <p className="text-xs text-slate-500 leading-relaxed">
              Output tokens cost{" "}
              <span className="text-violet-400 font-semibold">
                {(() => {
                  const m = MODELS.find((m) => m.id === config.primaryModelId);
                  return m ? (m.outputPerM / m.inputPerM).toFixed(1) : "5.0";
                })()}×
              </span>{" "}
              more than input — each requires a full autoregressive forward pass.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
