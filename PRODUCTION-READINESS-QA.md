# TSPDC Student Portal — pre-merge QA

Target branch: `hardening/production-readiness`
Base: `main`

## Automated checks
- Run `npm test` (Node's built-in test runner; no third-party runtime dependency).
- Confirm the four previously triple-overridden function names have no duplicate declarations.
- Confirm no empty catch blocks remain.
- Confirm every image element has an `alt` attribute.
- Confirm all network calls pass through the abortable 15-second timeout wrapper.
- Confirm Vercel security headers are present.

## Manual preview checks — required before merge
Use the newest READY Vercel preview for this branch. Do not use an older preview commit.

- [ ] Student login: valid credentials, invalid credentials, repeated invalid attempts, refresh, session restore.
- [ ] Admin login and admin dashboard.
- [ ] Attendance: faculty mark, save, reload, and verify persisted records.
- [ ] Library: issue, return, in/out visit, seat capacity, closing-time behavior.
- [ ] Training / bridge course: admin enrollment and student visibility.
- [ ] Mobile viewport: navigation, forms, notices, and all confirmation flows.
- [ ] Browser console: no uncaught errors; inspect CSP report-only violations.
- [ ] Response headers: HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy.

## Explicitly not covered by this patch
- Server-enforced student password verification / rate limiting. The current student login decrypts a client-side encrypted key; a true server-side lockout requires a coordinated authentication and RLS migration, not just a client-side counter.
- Replacing all native `prompt()` / `confirm()` calls with accessible asynchronous dialogs.
- Splitting the single HTML application into modules and adding full browser E2E tests.

Do not merge to `main` or deploy production until all manual preview checks pass and the remaining security/UX work is reviewed.
