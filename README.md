# NeoLend Financial Corp. — Frontend (`exfin-frontend`)

React + Vite + TypeScript frontend shell connected to the NeoLend API Gateway (`/api/*`).

## Quick Start

```bash
cp .env.example .env
npm install
npm run dev
```

App runs on `http://localhost:5173` and proxies `/api/*` to `http://localhost:3000`.

## Page Ownership (Conflict-Free Parallel Work)

Each HU lives in its own isolated folder under `src/pages/`:

| Route | Folder | HU | Owner |
|---|---|---|---|
| `/` | `src/pages/DashboardPage.tsx` | HU-01 | I1 |
| `/solicitud` | `src/pages/hu03-solicitudes/` | HU-03 | I2 |
| `/scoring` | `src/pages/hu04-scoring/` | HU-04, HU-05 | I3 |
| `/creditos` | `src/pages/hu06-creditos/` | HU-06 | I4 |
| `/desembolsos` | `src/pages/hu07-desembolsos/` | HU-07 | I4 |
| `/cobranza` | `src/pages/hu08-cobranza/` | HU-08 | I5 |
| `/inversionistas` | `src/pages/hu09-inversionistas/` | HU-09 | I5 |
| `/fraude` | `src/pages/hu10-fraude/` | HU-10 | I2 |
| `/educacion` | `src/pages/hu11-educacion/` | HU-11 | I5 |
| `/auditoria` | `src/pages/hu12-auditoria/` | HU-12 | I2 |

Use `apiRequest()` from `src/api/client.ts` for authenticated requests and `buildSseUrl()` for SSE streams (HU-09).
