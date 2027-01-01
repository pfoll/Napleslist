# Manual preview deploy (non-main branches)

Automatic Vercel preview deploys are off for ordinary PR branches. Hobby caps
deployments at 100 per rolling day, and preview deploys count toward that limit.

## Why not Ignored Build Step alone

`git.deploymentEnabled` prevents a deployment from being created for matching
branches. An Ignored Build Step still creates a deployment, then cancels it, and
canceled builds still count toward deployment quotas. Prefer
`git.deploymentEnabled` for branch gating.

## Automatic deploy rules

Committed in `vercel.json`:

- `main`: automatic production deploys stay on
- `preview-*`: opt-in automatic preview deploys (rename the branch if needed)
- `*`: all other branches stay off

## One-off preview for a UI-heavy PR

From a linked project checkout (with Vercel CLI auth already set up):

```bash
vercel pull --yes --environment=preview --git-branch="$(git branch --show-current)"
vercel build
vercel deploy --prebuilt
```

Or a single interactive preview:

```bash
vercel deploy
```

Do not pass `--prod` unless you intend a production deployment.

## Opt-in branch name

Push (or rename) the PR branch as `preview-<short-name>` when the PR needs a
linked preview URL without a manual CLI deploy. Only use this for UI-heavy work.
