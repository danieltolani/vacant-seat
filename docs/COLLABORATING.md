# How we ship Vacant Seat

Daniel owns the repo and the Vercel project (Hobby plan). Hadley is a GitHub
collaborator and works through Claude. These are the rules for everyone who
isn't Daniel, people and Claude alike.

## Why it works this way

Vercel's Hobby plan only deploys a commit from a private repo when the
**commit author is the Vercel account owner** (Daniel). So:

- PRs from Hadley will show **"Deployment was blocked"** on Vercel. That is
  expected and is **not** a bug to fix. Don't change Vercel settings, the
  project config or commit authors to get around it.
- Daniel merges with **"Create a merge commit"**. That merge commit is his, so
  Vercel builds `main` and the site goes live with everyone's work in it.
- **Squash** or **rebase** merges keep Hadley as the author and get blocked.

Docs: <https://vercel.com/docs/git#using-hobby-teams>

## How we ship

1. **Never push to `main`.** Always work on a branch off the latest `main`:
   ```sh
   git checkout main && git pull
   git checkout -b <short-topic>   # e.g. fix-exb-copy
   ```
2. Commit and push only to that branch, then open a PR into `main` with a clear
   title and a short summary of what changed and why.
3. Expect "Deployment was blocked" on the PR (see above).
4. There's no Vercel preview, so **check everything locally before opening the
   PR**:
   ```sh
   cd web && npm install && npm run dev   # open http://localhost:4321
   npx astro build                        # must end with "Complete!" and no errors
   ```
5. In the PR description, list where to check each change (page + what to look
   at) and attach screenshots at phone width (390×844) and desktop (1440×900).
6. **Daniel merges** with "Create a merge commit". Nobody else merges PRs.

## Keep safe

- Don't touch the `/rsvp` page or change how the RSVP form behaves there.
  Anything for the exhibition page goes behind `/exb`-only styles or props.
- Don't commit secrets, `.env` files, `node_modules`, `dist` or build output.
- Keep each PR small and focused on one thing. Don't reformat or tidy files
  you weren't asked to change.
- Don't rename or delete existing files unless that's the task.

## Style (match what's there)

- **Copy:** friendly, plain, human sentences. No clipped, robotic parallel
  lines like "One email, one sign-up" or "4 seats. 4 people."
- Keep all election content **non-partisan**: no parties, candidates or slogans.
- **Motion:** things coming in start fast and settle slowly
  (`cubic-bezier(0,0,0,1)`); things leaving start slow and exit fast; exits are
  shorter than entries; opacity fades are linear.
- On-page controls are square with the hand-drawn outlines
  (`lib/handframe.ts`). Reuse the existing hatch helpers
  (`web/src/components/HatchFill.astro`, `HatchNav.astro`) and the handframe
  helper instead of making new styles.

## Secrets and settings

Environment variables (email API keys, admin passwords, etc.) live only in
Vercel → Project → Settings → Environment Variables, which only Daniel can
see. PRs say in their description if a new variable is needed.

## If a merge doesn't deploy

Daniel pushes any commit of his own to `main` (or
`git commit --allow-empty -m "deploy" && git push`). Vercel then builds the
current `main`, including everything already merged.

## One-time setup (Daniel)

GitHub → repo **Settings → General → Pull Requests**:

- [x] Allow merge commits
- [ ] Allow squash merging (untick)
- [ ] Allow rebase merging (untick)

That leaves only the button that deploys.

## If we outgrow this

Vercel Pro is $20/month for Daniel plus $20/month for a second deploying seat.
It gives Hadley working previews and dashboard access. Not needed to launch.
