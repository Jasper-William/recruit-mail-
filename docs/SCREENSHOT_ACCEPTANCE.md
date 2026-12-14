# Screenshot Acceptance

Date: 2026-12-12. Tool: Playwright Chromium headless shell.
Auth/data: local Supabase test double (`tests/fixtures/mock-supabase.mjs`),
admin test user, no connected mailbox. This verifies layout/interaction,
not real Supabase integration.

## Captured (docs/screenshots/, 25 PNG)
- login-1440x900
- home / bulk-send / ai-send / email-accounts / history / admin-users at
  1440x900, 1280x800, 768x1024, 390x844

Regenerate: `npm run test:e2e` (includes screenshots.spec.ts).

## Homepage vs docs/DESIGN_REFERENCE.png
Matches: top-left orb + Recruit Mail, top-right mailbox pill + bell +
avatar, hero title/subtitle copy, exactly two glass cards with icon/title/
description/arrow, connect-email pill + platform note, light gray/white
Liquid Glass, large whitespace, no sidebar/KPI/charts/extra entries.
Differences: headline renders heavier in the Linux test font than the
reference (PingFang/SF on Apple devices will be closer); ambient orbs are
slightly more visible; card glass is a little flatter than the render.
Mobile (390px): brand, mailbox pill and avatar fit on one line; cards stack.

## Fixes made from screenshot review
- Mobile brand no longer wraps to two lines.
- AI mode tabs no longer wrap ("JD + 简历" stays on one line).
- Ambient orbs softened; homepage card width/height and connect pill
  proportions moved closer to the reference.

## Remaining
- Owner visual ACCEPTED recorded 2026-12-13. Brand since updated to
  Link-HR 邮件工作平台 + 02 tech-flower logo (top bar/login/invite/icon);
  screenshots predate the brand change.
- Screenshots and DESIGN_REFERENCE.png are binary files; the GitHub
  snapshot push channel cannot upload them, so they exist locally until an
  approved binary-upload route is used.
