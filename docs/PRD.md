# CodiCo

Product requirements, v1. Team **Codih**, BITS Pilani (Claude Builders Club). Last updated 21 Dec 2026.

## Problem
Small student project teams track progress in WhatsApp groups. Updates get lost in the chat, nobody has the full picture of who is doing what, and someone can get stuck, or two people can do the same work, without anyone noticing. Tools like Notion or Trello help only if someone keeps updating them by hand, which student teams rarely do. Our own team has this problem today.

## Users
- **Primary:** Team Codih, who will use CodiCo to build every future project.
- **Next:** other project teams in the Claude Builders Club (CBC) at BITS Pilani.
- **Later:** small student and hobby teams anywhere that keep their code on GitHub.

## Solution (MVP)
A web app (works on phone and desktop, installable as a PWA) that connects to a team's GitHub repo and keeps project status up to date **automatically**. Nobody updates status by hand.

1. **Task board with automatic status.** Tasks are GitHub Issues. A branch or PR that names an issue (`12-login`, "Closes #12") moves it to *In progress*; merging a PR that closes it moves it to *Done*. A PR that only mentions an issue ("see #5") does not change it.
2. **Stuck alerts.** A task is flagged when it is *In progress* with no commits or PR activity for 3 days, or assigned with no branch for 3 days. Issues labelled `non-code` are never flagged.
3. **Weekly summary.** Every Monday the app writes what got done, who is on what, what is stuck and what is next, and posts it to the team's Discord. It works as a plain template first; Claude (Haiku) rewrites it into a readable summary when an API key is set.
4. **Task steps.** Opening a task shows what it involves. The steps come from a checklist in the GitHub issue (`- [ ] step`, ticked as `- [x] step`): *To do* lists every step, *In progress* splits them into done and left. No AI. An issue without a checklist just shows its description.

Plus one chart: commits and closed tasks per member per week.

**"Working" on 5 Jan means:** features 1 and 2 run on CodiCo's own repo. Features 3 and 4 and the chart are bonuses.

## Out of scope
- In-app chat (teams keep using WhatsApp or Discord)
- Finding collaborators or experts
- Full repo visualizer, flowcharts, roadmaps
- AI suggestions for who should take which task
- Native Android and iOS apps
- Email and automatic WhatsApp messages
- Projects not on GitHub
- Claude reviews of finished tasks ("done well" and "could be better"): planned for after v1

## How it works
- **App:** Next.js (TypeScript, App Router, Tailwind) as a responsive PWA, hosted on Vercel's free tier.
- **Login + database:** Supabase (Postgres, "Sign in with GitHub").
- **GitHub data:** a CodiCo **GitHub App** installed on each team's repo. It sends webhooks (issues, pushes, PRs) and gives read access without storing anyone's personal token.
- **Status rules:** plain code, no AI.
- **Weekly job:** Vercel Cron, every Monday. Finds stuck tasks, builds the summary, posts it to a Discord webhook.
- **AI cost:** at most one Claude call per team per week, paid by CBC. Zero if no key is set.

## Milestones
- **21–22 Dec:** Learning sprint. Everyone builds and deploys a tiny Next.js app.
- **23 Dec:** Repo, Supabase and Vercel set up. Sign in with GitHub works in production.
- **24–29 Dec:** GitHub App, webhooks, issue import, board, status rules.
- **30 Dec–2 Jan:** Stuck alerts, weekly summary to Discord, chart.
- **3–5 Jan:** Bug fixes, phone layout, start running our next project on CodiCo.
- **Semester 2, weeks 1–4:** Use it daily ourselves; log every stuck task it catches.
- **Semester 2, weeks 5–8:** Onboard 2–3 CBC teams, then all CBC teams.

## Success metrics (end of semester 2)
- At least 50% of active CBC teams use it.
- ≥70% of members in those teams open it at least once a week.
- ≥80% of task statuses are correct without anyone editing them.
- Most stuck tasks are flagged before a teammate has to ask.
- Average rating ≥4/5 for "the weekly summary is useful".
- Team Codih uses it for every new project.
- Stretch: 100 teams outside BITS.

## Risks and open questions
- **No web experience yet:** setup and debugging may take longer than coding. One owner per area, Claude Code, and small PRs. If we fall behind, cut the chart, then the Claude rewrite of the summary.
- **Wrong status:** teams that don't link branches or PRs to issues get wrong status. We need a one-page setup guide (see CONTRIBUTING.md).
- **Webhooks while developing:** GitHub can't reach `localhost`, so test webhooks on the Vercel preview deploy or with a tunnel.
- **Unknown:** how many CBC teams are active; who in CBC manages the Claude API key and budget.
