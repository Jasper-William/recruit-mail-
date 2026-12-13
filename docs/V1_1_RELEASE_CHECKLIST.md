# Recruit Mail V1.1.0 Release Checklist

Date: 2026-12-13.

## Final status: NOT READY

Not READY FOR RELEASE and not READY WITH ACCEPTED RISKS: a P0 (bulk
queue real send stuck) is fixed locally but not yet deployed or
re-verified, and several owner/external steps remain. Production must
not be deployed and PR #2 must not be merged without explicit owner
approval.

## Checklist

| # | Item | State |
|---|---|---|
| 1 | Core features implemented (V1.1.0 scope, no V2.0) | Done |
| 2 | P0 issues resolved | **Open: bulk queue fix `b251bfb` awaiting deploy + real re-test** |
| 3 | P1 issues resolved or owner-accepted | Open: migration 0004, Google secret rotation, SMTP verification, cross-user isolation, Gmail refresh/revoke |
| 4 | Automated tests | Done 2026-12-13: lint/typecheck pass, 85 unit, build pass, E2E 4/4 |
| 5 | Real environment verification | Partial: login/DeepSeek/Gmail single/invite VERIFIED; bulk FAILED pending re-test; Outlook BLOCKED |
| 6 | User permissions / data isolation | Implemented + unit tested; two-account real verification pending |
| 7 | Email sending reliability | Single VERIFIED; bulk NOT VERIFIED (P0) |
| 8 | AI service | JD+resume VERIFIED; full matrix + migration 0004 pending |
| 9 | Database migrations | 0001–0003 executed (test); 0004 pending owner SQL |
| 10 | Vercel Preview | READY, sin1, owner-confirmed faster |
| 11 | Visual acceptance | Screenshots done; owner ACCEPTED pending |
| 12 | Documentation consistent | Updated in this audit (see V1_1_FINAL_AUDIT.md) |
| 13 | GitHub PR review | PR #2 Draft, unmerged; body/issues update pending owner route |
| 14 | Domain | `linktalent.work` purchased, unbound |
| 15 | Production env + approval | Not started; explicit owner approval required |

## Path to READY WITH ACCEPTED RISKS (minimum)

1. Deploy bulk queue fix to Preview; re-run 2-recipient bulk test
   (independent emails + history) successfully.
2. Owner runs migration 0004; re-test AI generation.
3. Rotate Google client secret; redeploy; re-test Gmail send.
4. Owner records visual ACCEPTED (or lists deviations to fix).
5. Owner explicitly accepts Outlook BLOCKED + interim Gmail SMTP
   sender for V1.1.0, or provides tenant/company mailbox.
6. Update PR #2 + issues; owner approves merge/production separately.
