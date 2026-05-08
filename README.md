# Field Ops Tracker

Lightweight, mobile-first Next.js (App Router) app that captures field-operations submissions into Google Sheets.

## Stack

- Next.js 14 (App Router) + TypeScript
- Tailwind CSS
- `googleapis` (service-account auth) — Sheets is the sole backend
- `lucide-react` icons

## Sheets

- **Master sheet** — must contain a tab named `Stores` with header row `City | Cluster | StoreName | StoreCode`.
- **Submissions sheet** — must contain a tab named `Submissions`. Each submission appends one row:
  `timestamp | agentName | city | cluster | storeName | storeCode | mainDistributor | usedPhonesPortion | refurbishedPhonesPortion`

The service account email must be shared on both sheets as **Editor**.

## Local setup

1. `npm install`
2. Copy `.env.local.example` → `.env.local` and fill in:
   - `GOOGLE_SERVICE_ACCOUNT_JSON` — entire service-account JSON on one line
   - `MASTER_SHEET_ID` — store-mapping sheet ID
   - `SUBMISSIONS_SHEET_ID` — optional, defaults to master
3. `npm run dev` → http://localhost:3000

## API

- `GET /api/stores` — returns `{ stores: [{ city, cluster, storeName, storeCode }] }`
- `POST /api/submit` — body validated server-side, appends to Submissions tab
