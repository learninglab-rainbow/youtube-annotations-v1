# Repository Guidelines

## Project Structure & Module Organization
- `src/app/`: App Router pages (`page.tsx`, `layout.tsx`), global styles.
- `public/`: Static assets (SVGs, icons). Served at `/`.
- `docs/`: Design notes and plans (e.g., YouTube annotations plan).
- `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`: Build, TS, and lint config.
- Suggested: `src/components/` for UI, `src/lib/` for utilities. Use `@/*` alias.

## Build, Test, and Development Commands
```bash
pnpm dev     # Start dev server (Turbopack) at http://localhost:3000
pnpm build   # Production build (Turbopack)
pnpm start   # Run built app
pnpm lint    # ESLint (Next core-web-vitals + TypeScript)
# Type check without emit:
pnpm exec tsc -p . --noEmit
```

## Coding Style & Naming Conventions
- TypeScript: strict mode enabled; prefer typed props and return values.
- Indentation: 2 spaces; keep lines focused and readable.
- Files: Next route files lowercase (`page.tsx`, `layout.tsx`); components `PascalCase.tsx` under `src/components/`.
- Imports: use `@/` for internal modules (`import X from '@/lib/x'`).
- Styling: Tailwind CSS v4 utilities in `globals.css`; keep class lists concise and semantic.
- Linting: ESLint flat config (`eslint.config.mjs`) with Next presets. Fix warnings before PR.

## Testing Guidelines
- No test framework configured yet. Recommended: Vitest for unit tests and Playwright for E2E.
- Naming: co-locate as `*.test.ts(x)` next to source or under `src/__tests__/`.
- Aim for coverage on helpers and critical UI logic (parsers, time-mapping, selections).
- Add `"test"` script when introducing a runner (e.g., `vitest`), and include CI later.

## Commit & Pull Request Guidelines
- Commits: small, focused; prefer Conventional Commits (e.g., `feat: add transcript word seek`).
- Branches: `feature/<slug>`, `fix/<slug>`, `chore/<slug>`.
- PRs must include: clear description, linked issues, screenshots or clips for UI, testing notes, and checklist (builds, `pnpm lint`, typecheck pass).
- Avoid unrelated refactors; remove `console.log` and dead code.

## Security & Configuration Tips
- Secrets in `.env.local`; never commit them. Use `process.env.*` via Next runtime.
- Validate untrusted input on any future API routes; avoid long-running jobs on Vercel edge/functions.
