# CodiCo

CodiCo is a project tracker whose task status updates itself from GitHub. Read `docs/PRD.md` for what we are building and what is out of scope. Do not add features from the "Out of scope" list.

@AGENTS.md

## Who you are helping
Team Codih: first-year CS students with a competitive programming background and almost no web experience. When you write code for us:
- Explain new web concepts (React components, server vs client code, API routes, env vars, migrations) in a few plain sentences the first time they come up.
- Prefer the simplest working approach over clever abstractions.
- Keep changes small enough to review in one sitting.

## Stack
- Next.js (App Router, TypeScript, `src/` dir, `@/*` import alias), Tailwind CSS
- Supabase: Postgres + GitHub login (`@supabase/ssr`)
- GitHub App + Octokit for issues, branches, PRs and webhooks
- Vercel hosting and Vercel Cron for the Monday job
- Claude API (Haiku) only for the optional weekly summary rewrite

## Where things go
- `src/app/` pages and API routes (`src/app/api/.../route.ts`)
- `src/components/` UI components
- `src/lib/` shared code: `supabase/`, `github/`, `status/` (status rules), `summary/`
- `supabase/migrations/` database schema as SQL files
- `docs/` PRD and guides

## Rules
- Status rules in `src/lib/status/` are pure functions with unit tests. No AI there.
- Never commit secrets. New env vars go in `.env.example` with a comment.
- Work on a branch named `<issue-number>-short-name` and open a PR with "Closes #<n>". Someone else reviews before merge.
- Run `npm run lint`, `npm test` and `npm run build` before opening a PR (CI runs them too).

## Commands
- `npm run dev` local server at http://localhost:3000
- `npm run lint`
- `npm test` unit tests (Vitest), e.g. the status rules
- `npm run build`
