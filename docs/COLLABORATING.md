# How we ship Vacant Seat

Daniel owns the repo and the Vercel project (Hobby plan). Hadley is a GitHub
collaborator and works through Claude. This is the whole workflow.

## Why it works this way

Vercel's Hobby plan only deploys a commit from a private repo when the
**commit author is the Vercel account owner** (Daniel). Commits written by
anyone else are blocked. So:

- Hadley's branches will show a blocked / failed Vercel preview. That is
  expected and harmless.
- When Daniel merges a PR with **"Create a merge commit"**, the new commit on
  `main` is authored by Daniel, so Vercel builds it and the site goes live with
  everyone's work in it.
- **Squash** or **rebase** merges keep Hadley as the author and get blocked.
  Don't use them.

Docs: <https://vercel.com/docs/git#using-hobby-teams>

## Daily flow

1. **Daniel** keeps pushing to `main` as usual. That deploys straight away.
2. **Hadley** asks Claude for a change. Claude pulls the latest `main`, makes
   the change on a new branch, and opens a pull request.
3. **Daniel** opens the PR, checks the change (pull the branch and run
   `cd web && npm run dev` if you want to see it), then presses
   **Merge pull request → Create a merge commit**.
4. Vercel builds `main` and the change is live in a minute or two.

Never push straight to `main` unless you're Daniel.

## If a merge doesn't deploy

Daniel pushes any commit of his own to `main` (or
`git commit --allow-empty -m "deploy" && git push`). Vercel then builds the
current `main`, including everything already merged.

## Secrets and settings

Environment variables (email API keys, admin passwords, etc.) live only in
Vercel → Project → Settings → Environment Variables, which only Daniel can
see. PRs will say in their description if a new variable is needed.

## One-time setup (Daniel)

GitHub → repo **Settings → General → Pull Requests**:

- [x] Allow merge commits
- [ ] Allow squash merging (untick)
- [ ] Allow rebase merging (untick)

That leaves only the button that deploys.

## If we outgrow this

Vercel Pro is $20/month for Daniel plus $20/month for a second deploying seat.
It gives Hadley working previews and her own dashboard access. Not needed to
launch.
