# REW4RD — release-readiness checkpoint — 2026-12-14

**Verdict: NO-GO LIVE.** This checkpoint is a source and account-state review, not a production acceptance certificate.

## Scope and evidence

- Repository: [takatakca/REW4RD](https://github.com/takatakca/REW4RD), default branch `main`.
- Main SHA observed: `1b8a01156b97994d56b8132e30391f0fa112ef80`. Its merge commit only changed `WORKLOG.md`; the commit status response contained no checks and the push-run lookup returned no workflow runs.
- No open PRs existed before this continuation. GitHub issue [#2](https://github.com/takatakca/REW4RD/issues/2) remains open for the Clover Developer Dashboard wave.
- Drive source note: [2026-10-26 — Nouvelle app Clover REW4RD by TAKATAK](https://docs.google.com/document/d/1opqxKtGcAk-NujENdVhF-jbEyCteI9OY/edit). It records the original package as a draft and says nothing was submitted.
- The latest owner note on issue #2 (2026-12-05) still records the Clover app as DRAFT, no verified Coolify deployment and no live card lifecycle acceptance. The current web reader could not access `https://rew4rd.on2go.ca/api/health`; that is not treated as an HTTP 404 or proof of global DNS failure.

## Source-level blockers

1. `app/api/cards/route.ts` calls `issueCard` with an amount and optional order ID. It does not verify a paid Clover order before creating an active balance.
2. `app/api/cards/reload/route.ts` calls `reloadCard` without an order ID or payment verification.
3. `app/api/cards/redeem/route.ts` only calls the internal ledger operation. It does not create the corresponding Clover custom-tender payment record. Creating a tender at OAuth connection time is not the same as recording a payment.
4. `withCard` uses an in-process `Map`; this does not serialize card operations across multiple application instances. The original cleanup comparison also retained completed lock entries; this continuation fixes that memory leak but does not solve distributed locking.
5. `liability()` asks for up to 100,000 cards, but the PostgreSQL store caps one list call at 10,000. The liability figure can therefore be incomplete above that volume.
6. Ecommerce checkout, email delivery, printable QR images, a shared multi-location ledger and native Clover Gift Cards API integration are not complete; the plan features are marked “Coming” in `lib/domain/index.ts`.

## Work completed on this continuation branch

- Added a Node 22 GitHub Actions CI workflow for `npm ci`, typecheck, tests and production build.
- Aligned the manifest and package metadata with the public name **REW4RD by TAKATAK** and added regression coverage for identity, tier prices and secret-free manifest values.
- Fixed cleanup of completed per-card in-process locks.
- Updated README and DEPLOY to make the current source limits and NO-GO release gates explicit.

These changes improve source quality and prevent misleading readiness claims. They do not make the app LIVE.

## Required owner / engineering gates

1. Configure and verify the Clover Developer Dashboard app `239362NZSVFSC`: app details, Orders/Payments/Customers/Merchant/Employees permissions, OAuth redirect, webhook URL and verification, Base/Premium/VIP plans.
2. Configure the intended Coolify app, PostgreSQL database, runtime-only secrets and scheduled job. Verify the public health endpoint, PostgreSQL storage mode, missing-variable list and the exact served release SHA.
3. Implement server-side paid-order verification and idempotency for card issuance and reload. Reject missing, unpaid, voided, refunded, offline or amount-mismatched orders.
4. Implement Clover custom-tender payment recording for redemption with a deterministic external payment reference and a recovery/reconciliation strategy. Do not consume the card balance before Clover confirms the bookkeeping payment.
5. Replace process-local locking with a transaction/row-lock or another database-backed atomic operation. Add pagination or aggregation for liability beyond 10,000 records.
6. Prove sandbox acceptance on a test merchant: issue, duplicate issue request, partial redemption, full redemption, concurrent redemption, reload, insufficient balance, disabled card, failed Clover payment, void/refund, webhook retry and uninstall.
7. Have the owner approve the legal texts and only then submit the listing. No real customer or merchant funds should be used for acceptance testing.

## Clover API references

- [Get all payments for an order](https://docs.clover.com/dev/reference/paygetorderpayments) — payment results and amounts.
- [Create a payment record on an order](https://docs.clover.com/dev/reference/ordercreatepaymentfororder) — requires a positive amount and valid tender ID; records an external tender for bookkeeping.
- [Clover app permissions](https://docs.clover.com/dev/docs/permissions) — Orders and Payments read/write scopes.
- [Create a custom tender app](https://docs.clover.com/dev/docs/creating-custom-tender-apps) — custom-tender integration requirements.

## Safety

No email sent; no purchase; no merchant transaction; no secret, DNS, Clover portal, Coolify, database or production setting changed. No merge or deployment is claimed.
