# First-day setup (every member)

1. Install **Node.js 22 LTS** (nodejs.org) and **Git** (git-scm.com). On Windows, Git for Windows is fine.
2. Install **VS Code** (or any editor) and **Claude Code** (claude.com/claude-code). Claude Code needs a Claude Pro plan or higher.
3. Accept the invite to the **Codih-BITS-Pilani** GitHub organization.
4. Clone and run:
   ```bash
   git clone https://github.com/Codih-BITS-Pilani/codico.git
   cd codico
   npm install
   npm run dev
   ```
   Open http://localhost:3000. You should see the CodiCo page.
5. Run `claude` inside the folder and ask: "Explain how this project is laid out and what I should learn first."

## Learning sprint (21–22 Dec)
Do the official Next.js "Learn" course chapters 1–6 (nextjs.org/learn), then build one page of your own in a separate scratch app and deploy it to Vercel. Ask Claude to explain anything that's unclear rather than copying code you don't understand.
