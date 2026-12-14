# Recruit Mail V1.1.0 Visual Acceptance

> 历史文档（审计/验收证据）。当前状态以 `docs/PROJECT_OVERVIEW.md` 为准（2026-12-14）。

Date: 2026-12-13. Design direction is frozen: Apple-inspired Liquid
Glass, light gray/white, minimal homepage with exactly two core cards,
no sidebar/KPI/charts. This audit did not redesign anything.

## Evidence

- Sole visual benchmark: owner-supplied `docs/DESIGN_REFERENCE.png`
  (local copy; binary upload to GitHub is blocked, so it is not in the
  repo and no substitute image may be used).
- 25 real Playwright Chromium screenshots in `docs/screenshots/`:
  home / bulk-send / ai-send / email-accounts / history / admin-users
  at 1440x900, 1280x800, 768x1024, 390x844, plus login-1440x900.
  Regenerated 2026-12-13 during this audit's E2E re-run
  (`npm run test:e2e`, Supabase test double for auth/data).
- Review notes and fixes: `docs/SCREENSHOT_ACCEPTANCE.md` (mobile brand
  wrap, AI mode-tab wrap, orb strength fixed; homepage matches the
  reference in structure/copy/cards; headline weight and orb visibility
  differ slightly in the Linux test font vs Apple devices).
- Owner used the real Preview homepage after login and called the
  frontend very successful (2026-12-12); invite email/confirm/set-
  password pages were owner-reviewed in real QQ/Gmail flows.
- **Product-owner visual ACCEPTED recorded 2026-12-13.**

## Pages covered

Login, homepage, bulk send, AI send, email accounts, history, admin
users (screenshots); invite email, invite confirm, set-password,
invite-invalid (real mailbox verification). Single send is part of the
AI-send page flow.

## Remaining

- Visual ACCEPTED is recorded (2026-12-13); no open visual decision.
- Screenshots and the design reference need an owner-approved binary
  route into the GitHub repo.
- Re-shoot after any future visual change; do not change the confirmed
  homepage design without owner approval.
