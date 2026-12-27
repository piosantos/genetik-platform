# Genetik Platform

Interactive frontend-only DNA mutation simulator built with Next.js (`output: 'export'`), Tailwind CSS, Framer Motion, and local IndexedDB progress tracking.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Scripts

- `npm run dev` — start the development server
- `npm run build` — build the static export into `out/` and generate `out/sw.js` via `scripts/generate-sw.mjs`
- `npm run start` — run Next.js server (not used for static export deployments)
- `npm run lint` — run ESLint 9 flat config (`eslint.config.mjs`)
- `npm run typecheck` — run TypeScript type checking (`tsc --noEmit`)
- `npm test` — run the Vitest regression and validation suite

## Architecture

- **100% static client-side app** — no backend, auth, or external database required.
- **Core biology engine** (`src/core/`)
  - `codon-table.ts` — complete 64-codon table with chemical polarity classes and `dnaToMrna`.
  - `alignment.ts` — zero-dependency Gotoh affine-gap global nucleotide aligner with prefix/suffix trimming and bounded DP memory guard.
  - `genetik-engine.ts` — DNA sanitization, stop-codon-aware translation, and alignment-aware mutation classification (`Silent`, `Missense`, `Nonsense`, `Nonstop`, `InFrameDeletion`, `InFrameInsertion`, `Frameshift`).
  - `goal-evaluator.ts` — declarative goal evaluator for scenario win/failure states.
- **Scenario registry** (`src/data/scenarios.ts`) — 5 statically generated HBB scenarios (`sickle-cell-hbb`, `silent-wobble-hbb`, `nonsense-truncation-hbb`, `frameshift-reading-frame-hbb`, `open-sandbox-hbb`).
- **Local progress** (`src/hooks/useLocalProgress.ts`) — schema-validated (`schemaVersion: 1`) per-scenario completion counts and history stored in IndexedDB via `idb-keyval`.
- **Tests** (`src/core/__tests__/`) — Vitest suite covering biological classification, alignment guards, scenario catalog validity, and storage schema validation.

- **Static PWA** — zero-dependency postbuild generator (`scripts/generate-sw.mjs`) hashes emitted files in `out/` and writes `out/sw.js` with a deterministic cache version; registered client-side via `ServiceWorkerRegister`.
- **Cloudflare Pages Deployment** — see below.

## Cloudflare Pages Deployment

- **Framework preset:** `Next.js (Static HTML Export)`
- **Build command:** `npm run build`
- **Build output directory:** `out`
- **Environment variable:** `NODE_VERSION` = `22` (also pinned via `.nvmrc`)

Edge redirects (`public/_redirects`) and security/caching headers (`public/_headers`) are bundled into `out/`.
