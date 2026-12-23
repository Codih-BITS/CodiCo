# How Team Codih works on CodiCo

We track CodiCo's own build exactly the way CodiCo will track other teams, so our repo becomes its first test data.

## The loop
1. Pick an issue assigned to you (or ask in the group which one to take).
2. Create a branch named after it: `4-github-login`.
3. Ask Claude Code for help. It reads `CLAUDE.md` and `docs/PRD.md` automatically, so start with something like: "Work on issue #4. Explain each new concept as you go."
4. Commit small and often. Push at least once a day, even unfinished work. That is how CodiCo (and the team) knows you are not stuck.
5. Run `npm run lint`, `npm test` and `npm run build`, then open a PR whose description says `Closes #4`. Only the branch name and closing words link a PR to an issue; a plain mention like "see #5" does not.
6. One teammate reviews it. Ask Claude to explain anything you don't understand in the diff, then approve.
7. Merge, then click **Delete branch**. The issue closes itself. (A leftover branch makes an issue that is still open look In progress.)

## Labels
- `owner:ui`, `owner:backend`, `owner:github`, `owner:weekly-job` for the area
- `non-code` for research, design or learning tasks
- `good-first-issue` for small warm-ups

## Never
- Commit `.env.local` or any key.
- Push straight to `main`.
