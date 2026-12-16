# Rightsize

Rightsize is a free LLM cost optimizer. You describe your workload (which models, how many requests, how long the prompts and answers are, and what the task is) and it shows what you spend today, which cheaper models still meet your quality bar, and which pricing levers you are not using yet.

Work in progress for the Meterline (fictional) Round 1 take-home. Full write-up, screenshots and decisions land here as the week goes on.

## Quick start

```bash
npm install
cp .env.example .env.local   # every variable is optional for local dev
npm run dev
```

Open http://localhost:3000.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generates route types, then `tsc --noEmit` |
| `npm test` | Vitest, once |
| `npm run build` | Production build |
