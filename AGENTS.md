# BuddhaChat Official Site Operating Contract

This repository publishes the BuddhaChat official website and application download experience.
Keep changes small, preserve existing download channels, and verify user-visible behavior before
promotion.

## Mandatory Staging-First Deployment Policy

Every website, H5, download-page, release-metadata/API, redirect, APK-delivery, Google Play, or
App Store-related change must pass through the designated staging environment before Production.

1. Run the relevant automated tests, lint/static checks, and production build locally.
2. Commit the candidate, push it to the remote repository, and record its exact Git SHA before
   deployment. Merge the exact candidate head into the existing `staging` branch; that push
   automatically creates its Standard Vercel Staging deployment. An unpushed working tree, local
   dev server, or preview screenshot is not staging evidence.
3. Verify the complete affected flow on staging using every relevant platform/device and retain
   fresh evidence. Download-flow verification must include displayed version/build, official
   source/domain, redirect target, user prompts, and artifact identity where applicable.
4. Once staging passes and the Owner gives explicit verbal/chat confirmation (Owner decision
   2026-12-08), the exact verified Git SHA is authorized to move toward Production without requiring
   the Owner to manually click approval controls in the admin UI.
5. Keep Vercel Git-triggered deployment enabled only for `staging` through
   `git.deploymentEnabled: { "staging": true, "*": false }`. Preview branches, `main`, and
   Production remain disabled; Production still uses exact-SHA deployment after Owner confirmation.
6. Never configure `main` to auto-deploy. Merging or pushing `main` must not create a Production
   deployment.
7. If staging is unavailable or fails verification, stop the promotion and record the blocker.
   Never bypass staging by substituting local verification or deploying directly to Production.

## Production Approval Gate

`NON_BYPASSABLE_PRODUCTION_APPROVAL`

Production releases require explicit Owner approval before mutating public Production state.
Per Owner decision 2026-12-08, **explicit verbal/chat confirmation from the Owner is sufficient
approval** — the Owner is not required to personally log into the BuddhaBloom admin UI to click
`staging_accepted`, `production_accepted`, or `promote_production`.

1. An agent may prepare code, push the exact candidate SHA, verify its automatic Staging deployment,
   and report Staging evidence and merge-integrity review results.
2. Before merging into `main` or promoting to Production, the agent must obtain explicit Owner
   confirmation in chat/conversation (or an existing admin UI approval record). Unprompted or
   inferred Production releases remain strictly prohibited.
3. Once the Owner explicitly confirms in chat, the agent may merge the exact verified `staging` SHA
   into `main` and execute the sanctioned release steps (including creating the exact-SHA Production
   Candidate, recording `staging_accepted` / `production_accepted`, and running `promote_production`
   when backend access is available) for that exact SHA.
4. Keep `vercel.json`, `legal-site/vercel.json`, and `master-router/vercel.json` configured so only
   `staging` auto-deploys (`git.deploymentEnabled: { "staging": true, "*": false }`). Never deploy
   Production from a dirty local working tree, unmerged branch, or unverified SHA.
5. If required Production credentials or backend workflow access are unavailable, report the exact
   missing capability and stop rather than fabricating evidence.
6. An explicit Owner request may also authorize an emergency rollback to a named previously live
   deployment.

The canonical state machine, evidence requirements, and safety rules are maintained in
`docs/PRODUCTION_RELEASE_POLICY.md` and enforced by `npm run check:release-policy` during every build.

## Production Safety

- Do not change or replace the published APK while testing a website-only download experience.
- Preserve WeChat external-browser handoff, Google Play access, App Store access, and immutable APK
  URLs unless the task explicitly changes them.
- After Production promotion, verify the live public route and confirm it serves the same candidate
  that passed staging.
- Never perform Production verification by first making an unapproved Production change. Candidate
  verification must use the backend-created, unaliased Production Candidate and stop for the owner's
  recorded backend approval before any public alias moves.
