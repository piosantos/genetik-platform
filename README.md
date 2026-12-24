# Genetik Platform

Interactive frontend-only DNA mutation simulator built with Next.js, Tailwind CSS, Framer Motion, and local IndexedDB progress tracking.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Scripts

- `npm run dev` — start the development server
- `npm run build` — build for production (includes PWA service worker generation)
- `npm run start` — run the production server
- `npm run lint` — run ESLint

## Architecture

- **100% client-side** — no backend, auth, or external database required.
- **Core engine** (`src/core/genetik-engine.ts`) — DNA normalization, codon translation, and mutation analysis (Silent, Missense, Nonsense, Frameshift).
- **Local progress** (`src/hooks/useLocalProgress.ts`) — stores per-scenario completion counts and victory history in IndexedDB via `idb-keyval`.
