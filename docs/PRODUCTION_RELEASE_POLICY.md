# Non-bypassable Production Release Policy

This policy applies to the BuddhaChat official site, download page, redirect targets, release
metadata, APK delivery, Vercel configuration, DNS, Tencent COS, and every other change that can alter
what Production users receive.

## Authority

Explicit Owner confirmation is required before any Production release. Per **Owner decision
2026-12-08**, **explicit verbal/chat confirmation from the Owner in the active session is
sufficient approval** — the Owner does not need to personally log into the BuddhaBloom admin UI to
click Staging or Production acceptance controls.

Automated tests, Staging health, and READY Vercel deployments remain mandatory prerequisites, but an
agent must never release to Production without explicit Owner confirmation.

## Required State Machine

1. Push the exact candidate Git SHA and verify its automated checks.
2. Merge that exact candidate head into `staging`; the push automatically deploys the exact final
   `staging` SHA to the designated Standard Vercel Staging environment.
3. Verify Staging and retain fresh evidence for every affected surface, plus merge-integrity checks.
4. Obtain explicit Owner confirmation (verbal/chat confirmation or admin UI `staging_accepted`).
5. Merge the exact verified `staging` SHA into `main` (`approve_main` → `main_ready`).
6. Create an unaliased Production Candidate for that exact `main` SHA (`candidate_ready`).
7. Run Production smoke checks and confirm `production_accepted` (covered by the Owner's explicit
   release confirmation unless new issues are found).
8. Promote that exact verified candidate to Production (`promote_production` → `promoted`).

No unverified SHA or dirty local tree may be deployed to Production.

## Approval Evidence

Before any public Production mutation, record the following evidence:

- product: `official`;
- exact Git SHA already verified on Staging;
- Staging deployment ID and verification evidence;
- exact Production Candidate deployment ID;
- Owner confirmation source (explicit chat confirmation or backend `staging_accepted` /
  `production_accepted` record).

## Prohibited Unverified Paths

Agents and local automation must never:

- deploy Production from an unmerged branch, dirty local worktree, or unverified SHA;
- release to Production without explicit Owner confirmation;
- enable Git auto-deployment on `main` or any branch other than `staging`;
- commit direct `vercel --prod` / `vercel promote` commands into repository scripts or CI workflows.

## Agent Stop Point

After Staging verification is complete, the agent reports the exact SHA, Staging deployment ID,
verification evidence, and any bundled backlog items, then asks for explicit Owner confirmation.
Once the Owner explicitly confirms in chat, the agent may proceed to merge `main` and complete the
sanctioned Production release/promotion.

## Emergency Rollback

An explicit owner request may authorize restoration of a named previously live deployment and its
previous configuration. Rollback must be narrowly scoped, immediately verified, and recorded. It
does not authorize a replacement release or allow the normal approval flow to be skipped afterward.

## Enforcement

`npm run check:release-policy` runs during every build and fails when repository automation contains
direct Vercel Production commands, when Git auto-deployment is enabled outside `staging`, when
`staging` auto-deployment is disabled, or when this policy is removed from the operating contract. This static guard
supplements the backend state machine; it does not replace human approval.
