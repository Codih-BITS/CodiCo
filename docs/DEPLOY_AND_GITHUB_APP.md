# Deploying to Vercel and creating the GitHub App

Step-by-step for issues #2 and #7. Do #2 first: the GitHub App needs the production URL.

## Words you will meet

- **Deploy**: Vercel takes our code from GitHub, runs `npm run build`, and puts the result on a public URL.
- **Production vs preview**: every push to `main` updates the *production* site (the real URL). Every pull request gets its own *preview* URL, so a reviewer can click around before merging.
- **Environment variables (env vars)**: settings and secrets (API keys, passwords) that the code reads at run time with `process.env.NAME`. They never go in git. Locally they live in `.env.local`; on Vercel you type them into the dashboard. `.env.example` lists every name with no values, so teammates know what to set.
- **Webhook**: instead of us asking GitHub "anything new?" every minute, GitHub sends an HTTP POST to a URL of ours whenever something happens (issue opened, branch pushed, PR merged). That URL is an **API route**: a file at `src/app/api/.../route.ts` that runs on the server, not in the browser.
- **GitHub App**: an "app account" on GitHub that a team installs on its repos. It gets only the permissions we ask for, and GitHub sends it webhooks for those repos. Better than a personal token: it does not depend on one person's account and can be installed by other teams later.

## Before you start: the repo must be deployable

Vercel's free **Hobby** plan cannot deploy a **private repo owned by a GitHub organization**. That is why `Codih-BITS/CodiCo` is **public**: it is free, and we never commit secrets, so nothing private is exposed. Making it private again would stop deploys unless someone pays for Vercel **Pro**.

## #2 Set up Vercel

1. Go to https://vercel.com/signup and choose **Continue with GitHub**. Pick the Hobby (free) plan.
2. On the dashboard click **Add New... > Project**.
3. Under "Import Git Repository", click **Adjust GitHub App Permissions** (or "Install") and give Vercel access to the **Codih-BITS** organization, at least the `CodiCo` repo. You may need to be an org owner, or ask one to approve it.
4. Click **Import** next to `Codih-BITS/CodiCo`.
5. Vercel detects **Next.js** by itself. Leave build settings as they are. Skip environment variables for now (we add them as each issue needs them).
6. Click **Deploy**. After a minute or two you get a URL like `https://codico-xxxx.vercel.app`. Open it: you should see the CodiCo home page.
7. Optional: in **Settings > Domains** you can change the name to something like `codico.vercel.app` if it is free.
8. Check the two automatic behaviours:
   - Push any small change to `main` (via a merged PR) and watch **Deployments**: a new production deploy starts.
   - Open a PR: the Vercel bot comments on it with a preview link.
9. Add the production URL to `README.md` in a PR with `Closes #2`.

Env vars on Vercel live in **Project > Settings > Environment Variables**. Tick Production, Preview and Development unless an issue says otherwise. After adding or changing one, **redeploy** (Deployments > ... > Redeploy), because a running deploy keeps the old values.

## #7 Create the CodiCo GitHub App

You need to be an **owner** of the Codih-BITS org.

1. Go to https://github.com/organizations/Codih-BITS/settings/apps and click **New GitHub App**.
2. Fill in:
   - **GitHub App name**: `CodiCo` (must be unique on all of GitHub; if taken, try `CodiCo by Codih`).
   - **Homepage URL**: your production URL from #2.
   - **Callback URL / Setup URL**: leave empty for now (issue #9 adds a setup URL).
   - **Webhook > Active**: ticked.
   - **Webhook URL**: `https://codicobits.vercel.app/api/github/webhook` (our production URL from #2). The code is in `src/app/api/github/webhook/route.ts`.
   - **Content type**: `application/json`, if GitHub shows the choice.
   - **Webhook secret**: generate a random string and keep it. One way: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. GitHub signs every webhook with it, and #8 uses it to check the request really came from GitHub.
3. **Repository permissions** (everything else stays "No access"):
   - Contents: **Read-only** (branches and pushes)
   - Issues: **Read-only**
   - Pull requests: **Read-only**
   - Metadata: Read-only (GitHub sets this automatically)
4. **Subscribe to events**: tick **Issues**, **Issue comment**, **Pull request**, **Push**, **Create**. (Create fires when a branch is made. Comments count as activity for stuck alerts.)
5. **Where can this GitHub App be installed?** Choose **Only on this account** for now.
6. Click **Create GitHub App**.
7. On the app's page:
   - Note the **App ID** near the top.
   - Scroll to **Private keys** and click **Generate a private key**. A `.pem` file downloads. Treat it like a password: never commit it, never paste it in chat.
8. Put the three values in Vercel (Settings > Environment Variables) and in your own `.env.local`:
   - `GITHUB_APP_ID` = the App ID
   - `GITHUB_APP_PRIVATE_KEY` = the whole contents of the `.pem` file, including the `-----BEGIN` and `-----END` lines. Vercel accepts multi-line values; paste it as is.
   - `GITHUB_WEBHOOK_SECRET` = the secret from step 2
9. **Install** the app: left menu **Install App > Install** on Codih-BITS, choose **Only select repositories > CodiCo**.
10. Check it works: on the app settings page open **Advanced > Recent Deliveries**. Open an issue on the repo and you should see a delivery appear with a green tick (status 200). A 401 means the webhook secret on GitHub and in Vercel differ; a 500 means `GITHUB_WEBHOOK_SECRET` is missing in Vercel or you have not redeployed since adding it.
11. Share the App ID and webhook secret with the teammates who need them through a private channel (not the repo, not a public Discord channel). Close #7 with a comment saying what you set up.

If the private key ever leaks, delete it on the app page and generate a new one.
