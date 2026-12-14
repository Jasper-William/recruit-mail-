# Recruit Mail V1.1.0 Release Checklist

> 历史文档（审计/验收证据）。当前状态以 `docs/PROJECT_OVERVIEW.md` 为准（2026-12-14）。

Date: 2026-12-13.

## Final status: READY WITH ACCEPTED RISKS

The P0 (bulk queue real send) is closed and VERIFIED in the real
environment (2026-12-13); migration 0004 is executed with AI
generation re-tested; owner visual ACCEPTED is recorded. On
2026-12-13 the owner explicitly accepted for V1.1.0 delivery:
Outlook OAuth BLOCKED, the interim Gmail SMTP sender, and not
rotating the exposed Google client secret now (accepted risk; rotate
before formal external sales). Production must not be deployed and
PR #2 must not be merged without explicit owner approval.

## Checklist

| # | Item | State |
|---|---|---|
| 1 | Core features implemented (V1.1.0 scope, no V2.0) | Done |
| 2 | P0 issues resolved | **Done: bulk queue VERIFIED 2026-12-13 (migration 0005 grant + `b251bfb`); no open P0** |
| 3 | P1 issues resolved or owner-accepted | Migration 0004 done; owner-accepted: Google secret not rotated, Outlook BLOCKED, interim Gmail sender. Still unverified: SMTP, cross-user isolation, Gmail refresh/revoke |
| 4 | Automated tests | Done 2026-12-13: lint/typecheck pass, 85 unit, build pass, E2E 4/4 |
| 5 | Real environment verification | Login/DeepSeek/Gmail single/invite/bulk/0004 AI re-test VERIFIED; Outlook BLOCKED (owner-accepted); SMTP + cross-user isolation pending |
| 6 | User permissions / data isolation | Implemented + unit tested; two-account real verification pending |
| 7 | Email sending reliability | Single + bulk VERIFIED (Gmail, 2026-12-13) |
| 8 | AI service | JD+resume VERIFIED; migration 0004 executed, AI re-tested; full matrix incomplete |
| 9 | Database migrations | 0001–0005 executed (test project) |
| 10 | Vercel Preview | READY, sin1, owner-confirmed faster |
| 11 | Visual acceptance | Screenshots done; **owner ACCEPTED 2026-12-13** |
| 12 | Documentation consistent | Updated in this audit (see V1_1_FINAL_AUDIT.md) |
| 13 | GitHub PR review | PR #2 Draft, unmerged; body/issues update pending owner route |
| 14 | Domain | `linktalent.work` purchased, added to Vercel bound to `feature/full-stack-v1`; owner DNS in progress |
| 15 | Production env + approval | Not started; explicit owner approval required |

## Remaining path to merge/production

1. ~~Bulk queue re-verification~~ Done 2026-12-13 (VERIFIED).
2. ~~Owner runs migration 0004; re-test AI generation.~~ Done
   2026-12-13.
3. ~~Owner records visual ACCEPTED.~~ Done 2026-12-13.
4. ~~Owner explicitly accepts Outlook BLOCKED + interim Gmail SMTP
   sender, and not rotating the exposed Google client secret.~~
   Accepted 2026-12-13 (secret to be rotated before external sales).
5. Owner DNS for `linktalent.work` takes effect; verify HTTPS.
6. Switch callbacks/template to the domain (NEXT_PUBLIC_APP_URL,
   Supabase Site/Redirect URLs, Google redirect URI, invite template
   logo URL); re-test login/invite/Gmail.
7. Update PR #2 + issues; owner approves merge/production separately.
