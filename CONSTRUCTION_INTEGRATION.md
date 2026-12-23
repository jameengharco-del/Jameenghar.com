# JameenGhar Construction integration

The homepage and Owner, Seller and Buyer workspaces link to the Construction
marketplace. Published merchant products can populate the promotional cards.
When no published products are available, the cards link to the marketplace.

Verified JameenGhar accounts can apply as merchants. The Owner reviews
applications and products. Approved merchants manage price and stock and
receive private enquiries and price discussions. Buyers can send enquiries
and use the private conversation. Notifications are in-page unread indicators.
Delivery, payments and external messaging are outside this release.

## Rollout

1. Run the existing repository checks and the construction smoke checks.
2. Test the Firestore rules in an isolated emulator with Owner, merchant,
   buyer, unverified and unrelated accounts. Verify both allowed and denied
   reads and writes, including unpublished products and private messages.
3. Review the rules and deploy them separately to the intended Firebase
   project only after approval. Merging frontend code alone does not deploy
   Firestore rules. Until then, protected operations may show access errors.
4. Verify merchant onboarding, product approval, catalogue, enquiry and
   private chat with test accounts before onboarding real merchants.

No paid services are configured. Firebase usage remains subject to free
quota limits. This change does not enable billing, delivery or payments.

## Site Khata Book

The homepage and Construction marketplace feature the private site ledger.
It reuses the existing verified JameenGhar Firebase session on the same
domain. Each account can create sites, group expenses by category and
supplier, record cash/online/cheque payments, track balances, void an
incorrect entry with a reason, and export the site ledger to CSV.
Amounts are stored in paise. Payments are bookkeeping entries and do not
move money. Only the verified account owner can read its ledger.

The isolated Firestore emulator tests are in
`scripts/test-construction-rules-emulator.mjs`. Start an emulator with
the staged `firestore.rules`, project ID `demo-jameenghar` and loopback
port 8789, then run the test with Node. The test resets only that demo
project in the local emulator. Run `node --test scripts/test-khata.mjs
scripts/test-construction-integration.mjs` for the local checks.
The staged files have not been deployed. Review and explicit approval
are required before deploying the rules or merging into the live site.
