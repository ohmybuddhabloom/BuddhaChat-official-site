# BuddhaChat Legal Site

This directory is the production source for `legal.buddhachat.online`.

- Vercel project: `buddhachat-legal`
- Production branch: GitHub `main`
- Project root directory: `legal-site`
- Public routes: `/privacy`, `/terms`, `/account-deletion`, `/support`, `/child-safety`
- Standalone apps (2026-12-03): `/xixin/*` (息心冥想 Xixin Mindful Meditation) and `/classics/*`
  (随身典籍 Pocket Classics), each with `privacy`, `terms`, `support`, `account-deletion`. They are generated
  from the apps' content file by `gen.mjs` (kept with the standalone apps); edit the source, then regenerate.

Vercel Git Integration deploys only the `staging` branch automatically.
Production is created from the exact Owner-approved `main` SHA through the
shared release console. Do not deploy this directory from a local worktree.
