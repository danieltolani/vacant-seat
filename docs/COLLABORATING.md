# How we ship Vacant Seat

Daniel owns the repo and the Vercel project (Hobby plan). Hadley is a GitHub
collaborator and works through Claude. These rules apply to everyone, people
and Claude alike.

## Why it works this way

The repo is **public**, and Vercel's docs say collaboration is free for public
repositories, even on the Hobby plan. So every collaborator's pushes and merges
build on Vercel: branches get a preview link and merges to `main` go live.
Docs: <https://vercel.com/docs/deployments/troubleshoot-project-collaboration>

Because the code is public, **never commit secrets**. Keys and passwords live
only in Vercel's environment variables.

## How we ship

1. **Never push to `main`.** Always work on a branch off the latest `main`:
   ```sh
   git checkout main && git pull
   git checkout -b <short-topic>   # e.g. fix-exb-copy
   ```
2. Commit and push only to that branch, then open a PR into `main` with a clear
   title and a short summary of what changed and why.
3. Vercel posts a **preview link** on the PR. Check the change there.
4. Before opening the PR, also check locally:
   ```sh
   cd web && npm install && npm run dev   # open http://localhost:4321
   npx astro build                        # must end with "Complete!" and no errors
   ```
5. In the PR description, list where to check each change (page + what to look
   at) and attach screenshots at phone width (390×844) and desktop (1440×900).
6. Once the preview looks right, anyone with write access can merge with
   **Create a merge commit**. The site goes live a minute or two later.
   Claude never merges PRs itself: a person presses the button.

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

## If a deploy fails

Open the failed deployment in Vercel (the link is on the PR or the commit),
read the build log, fix it on a branch and open a new PR.

## If the repo has to go private again

Vercel Hobby will then only build commits authored by Daniel. Hadley's PRs
would need Daniel to merge them with "Create a merge commit", or the project
would need Vercel Pro ($20/month plus $20 per extra deploying seat).
