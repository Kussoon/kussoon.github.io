# Repository work instructions

## V2 development / publication boundary (updated 2026-12-04)

- This repository is public, including its Git files and history. Never put new drafts, experiments, review HTML, unreleased articles or their assets under its `v2/` (or elsewhere in the public repository for private review).
- Create and update V2 work in the separate **private** repository `Kussoon/kussoon-v2-preview`. Since 2026-12-04 its dedicated Cloudflare Worker uses a rotating, seven-day limited-access entry URL, not interactive Cloudflare login for normal review. This is limited publication by possession of the current URL, not strictly private authentication. Do not use public Pages or public PR artifacts to share unpublished material.
- Before starting V2-related work, read the current `AGENTS.md` in both repositories and the private repository's `README.md`. These documents govern the current preview procedure. Obtain the current entry URL using the instructions in the private repository, never reuse an expired URL from a chat, and give the owner the current entry URL and expiry privately after verifying the deployed preview where possible. Report any unverified checks explicitly.
- An instruction to upload to V2 means deploy through the private repository's dedicated preview environment. Entry URLs change every Friday at 00:00 JST. No interactive login or Service Token is required for the normal weekly-link mode. Keep the entry URLs, access strings and their schedule out of public repositories, public PRs, public artifacts, public links and sitemaps. Never place personal information, credentials or confidential material in the limited-access preview. Preserve noindex, no-store and no-referrer protections and deny missing or expired access.
- Public `v2/` is a frozen legacy snapshot (not the current town-map specification), excluded from GitHub Pages by `_config.yml` (PR #851). Existing references needed by legacy tests are not permission to add or update public drafts. Do not remove the exclusion or restore public preview links.
- Publish only approved final material into the appropriate official directories, with existing regression checks and formal URL compatibility. Do not expose credentials or private preview contents.
- For town-map work, read the current normative specification in the private repository; if it cannot be accessed, stop and report the blocker rather than rely on the frozen historical copy.

## Town maps (Kussoon / SVG)

**MANDATORY before reading or changing any town-map code, UI, quiz, label, source data or tests:**\n**R-TOWN-00: ONE nationwide normative specification, no city-specific specifications or separate behavior rules. Municipality differences are input data only. When a new structural case is found, generalize the shared engine and update the single master specification, never add municipality-specific branches.**
1. Read the full authoritative specification in the private repository `Kussoon/kussoon-v2-preview`: `v2/docs/town-map/TOWN_MAP_MASTER_SPEC.md` (ID `TOWNMAP-SSOT-001`).
2. Check current `main`, existing accepted implementations, relevant older PRs and regression tests for the same issue. Do **not** discard previously accepted changes by copying an older pilot or recreating the app.
3. In the PR description include the exact marker `Town-map spec: TOWNMAP-SSOT-001`, impacted `R-TOWN-` rules, prior fixes checked, intentional differences, and test evidence.
4. For changes in behavior, build an isolated comparison and get acceptance before changing formal pages. Run the affected regression suite. For bug fixes, add a reproducing regression test. Update the master specification/change log only when a normative behavior changes.
5. Do not replace/delete old formal URLs or silently migrate navigation. Use SVG as the common implementation for future town maps; old Leaflet/C versions are historical references only.

The master specification is the **only normative source**. Prior specs, draft PRs and chat summaries are history, not an alternate source of truth. If something is uncertain, record it as unverified rather than improvise.
