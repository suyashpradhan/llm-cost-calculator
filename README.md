# LLM Cost Calculator

An interactive tool for quantifying and optimizing LLM production costs. Uses real tokenizer counts and 2026 model pricing to estimate monthly spend, then models five optimization levers so you can see the impact of each — individually and stacked.

Everything runs 100% client-side. No data leaves your browser.

## Features

- **Real token counting** — tokens are counted with `js-tiktoken` (`cl100k_base`), not estimated.
- **Real 2026 pricing** — Anthropic (Haiku 4.5, Sonnet 4.6, Opus 4.6) and OpenAI (GPT-4o, GPT-4o mini), with separate input, output, and cached-input rates.
- **Workload modeling** — configure calls/month, system/user/history/output token budgets, workload type, and agent turns.
- **Five optimization levers** — toggle each and watch cost update live:
  - **Model Routing** (−40–70%) — send simple calls to a cheaper model
  - **Prompt Caching** (−45–90%) — cache the static portion of prompts
  - **Compaction** (−30–60%) — shrink conversation history
  - **Batching** (−50%) — route eligible calls through batch APIs
  - **Output Optimization** (−10–20%) — reduce output tokens (the priciest tokens)
- **Live dashboard** — animated monthly-cost breakdown reflecting active levers. Levers stack: combined 60–80% reduction is achievable.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the app.

## Scripts

- `npm run dev` — start the development server
- `npm run build` — production build (static export to `out/`)
- `npm start` — serve the production build

## Tech Stack

- [Next.js 16](https://nextjs.org) (App Router, static export)
- React 19
- [Tailwind CSS v4](https://tailwindcss.com)
- [framer-motion](https://www.framer.com/motion/) for animated values
- [js-tiktoken](https://github.com/dqbd/tiktoken) for tokenization

## Project Structure

```text
app/           Next.js App Router — layout, page, global styles
components/     UI panels (Workload, Levers, CostDashboard, AnimatedNumber)
hooks/          useTiktoken — client-side token counting
lib/            pricing.ts (model rates), calculator.ts (cost + lever math)
```

## Notes

- Pricing is current as of **June 2026** (USD per million tokens) and lives in [`lib/pricing.ts`](lib/pricing.ts). Update it there as rates change.
- Cost and lever math lives in [`lib/calculator.ts`](lib/calculator.ts).
