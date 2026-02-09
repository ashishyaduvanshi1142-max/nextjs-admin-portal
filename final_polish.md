
# Final Polish & Security Check

## Completed Features
- Auth (Login/Signup/Middleware)
- Wallet (Deposit RPC, Withdraw Request, History)
- Earn Tab (Realtime Contest List, Join Logic)
- Game Loop (Timer, Score Submission, Prevent Replay)
- Admin Panel (Create Contest, Manage Users, Withdrawals, Publish Results)

## Remaining Tasks
- [ ] Add `sonner` for better toasts (User requested polish).
- [ ] Verify Admin RLS policies applied.
- [ ] Test End-to-End flow.

## RLS Verification
- `profiles`: Public Read, Insert Own, Update Own. (OK)
- `wallets`: User Read Own. Update via RPC only. (OK)
- `transactions`: User Read Own. Updates via RPC or Admin. (OK - Added Admin Policy)
- `contests`: Public Read. Admin Insert/Update. (OK - Added Admin Policy)
- `contest_entries`: Public Read. User Insert via RPC (prevent direct). (OK)

## Anti-Cheat Measures
- Users cannot update `wallets` directly.
- Users cannot insert `contest_entries` directly.
- `join_contest` RPC checks balance and double-entry server-side.
- `submit_score` RPC checks contest status.
- Timer is client-side but irrelevant if they can't submit after status changes?
  - Actually, `submit_score` doesn't check *time*, but checks contest status.
  - If contest is 'open' or 'full', they can submit.
  - If admin marks 'completed', they cannot.
  - Potential Issue: User starts game, waits 1 hour, then submits?
  - Fix: Store `joined_at` in `contest_entries`.
  - In `submit_score`, check `now() - joined_at < (30 seconds + buffer)`.
  - Adding this check is crucial for "Server-side timer control".

## Fix Plan
1. Update `submit_score` RPC to enforce time limit.
