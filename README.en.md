# Family Nest

[![CI](https://github.com/jaylinwang/family-nest/actions/workflows/ci.yml/badge.svg)](https://github.com/jaylinwang/family-nest/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-Try%20Now-16a34a)](https://family-nest-nu.vercel.app)

> Open-source financial runway & transition ledger + AI planning Skill for career breaks, freelancing, and indie startups.
>
> **Live Demo**: https://family-nest-nu.vercel.app (browser-only LocalStorage isolation, no sign-up required)
> **中文文档**: [README.md](./README.md)

When you leave a full-time job to build your own thing, freelance, or take a sabbatical, traditional expense trackers miss what actually keeps you and your partner awake at night:

1. **Without touching our emergency reserve, how long can our money comfortably last?**
2. **How many extra days of living expenses did this month's side income cover?**
3. **If things don't work out by our target date, how much cushion will we still have left?**

**Family Nest** answers these three questions in plain, anxiety-free language — as a mobile-first PWA with a one-page calm overview for your partner, 100% self-hostable and privacy-first.

---

## Highlights

- **Plain language, zero jargon**: Locks your emergency reserve separately and calculates your runway strictly on usable funds.
- **Family & Solo modes**: Switch seamlessly between a two-person household view (with a minimal one-page partner overview and 1-click summary copy) and a solo builder mode.
- **Modular toggles**: Enable or hide Equity/RSU, Mortgage/Debt, Transition Subsidies (e.g., unemployment benefits), and your Transition Agreement as needed.
- **Monthly itemized ledger + interactive stress tester**: Pre-fills monthly fixed bills, logs variable expenses and side income, and lets you drag sliders to test zero-income or partial-income scenarios.
- **Built-in AI Agent Skill (`transition-planner`)**: Located at [`skills/transition-planner/SKILL.md`](./skills/transition-planner/SKILL.md) (compatible with Antigravity, Claude Code, Cursor, Codex). Interviews you in 5 steps, stress-tests your finances, and exports a `family-nest-init.json` ready to import in 1 click.
- **4 storage modes out of the box**:
  - **Browser-only mode** (zero backend, LocalStorage + JSON export)
  - **Vercel + Upstash Redis** (free persistent cloud sync + passcode protection)
  - **Docker / NAS JSON file** (`docker compose up -d`)
  - **Standard Redis TCP**

---

## Quick Start

### Local Development

```bash
git clone https://github.com/jaylinwang/family-nest.git
cd family-nest
npm install
npm run dev
```

### Deploy on Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fjaylinwang%2Ffamily-nest&env=FAMILY_PASSCODE,SESSION_SECRET)

Add an **Upstash Redis** store from Vercel Marketplace for persistent multi-device sync, or leave env vars empty to run in zero-backend Browser Demo mode.

### Self-Host with Docker / NAS

```bash
FAMILY_PASSCODE=your-passcode SESSION_SECRET=$(openssl rand -hex 24) docker compose up -d
```

Data is persisted to `./data/family-nest.json`.

---

## License

[MIT](./LICENSE)
