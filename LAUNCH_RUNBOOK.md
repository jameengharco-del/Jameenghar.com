# JameenGhar launch runbook

## Scope
Use a controlled Jaipur pilot first. No paid services or billing changes are required by this runbook. Check actual provider quotas and current billing settings before increasing traffic. A public launch and marketing campaign require a separate Owner decision.

## 1. Inventory and review
Open Owner Dashboard → Launch Readiness. Scan published listings, unpublish explicitly flagged demo records, and retain the records for recovery. The public site also filters demo and unverified listings. Review genuine submissions in Listings & Review. Obtain the seller's authorization and check applicable RERA information before approval. Duplicate warnings are suggestions requiring human review. Never publish sample records.

## 2. Private pilot
Use consenting real Buyer and Seller accounts and 5–10 genuine listings if available. Verify email receipt, sign-in, password reset, listing submission, Owner review, public property display, matching and two-way chat. Test email and phone notification receipt on the recipient's device after permission is granted. Check Android, iPhone, slow network and interrupted uploads. Record pass/fail in Launch Readiness. No real account, delivery or listing is assumed verified by an automated test.

## 3. Privacy and security
Test using separate Owner, Buyer, Seller and signed-out sessions. Verify private pins, documents, contact details and chats cannot be read by unauthorized users. Check account recovery and permission revocation. Review Firebase rules and the existing automated authorization tests. Review privacy, terms and grievance contact with the business and a qualified adviser. Confirm which Rajasthan RERA registration and advertising requirements apply. Do not rely on automated media screening alone.

## 4. Backup and recovery
Owner Dashboard → Launch Readiness can download an encrypted snapshot of selected core Firestore collections. It reads up to 1,000 records per collection and stops if the limit is exceeded. The backup excludes Firebase Authentication accounts, nested collections such as chat messages and lead activities, and ImageKit media and private proof files. It is not a complete disaster-recovery backup. Keep the passphrase separately in a secure password manager and store the encrypted file in a protected location.

To verify a backup offline, use Node 22 or later and run `node scripts/verify-core-backup.mjs FILE.jghbackup` in a trusted terminal. The script prompts without echo and prints record counts only. Never send the passphrase in chat or commit the file.

For recovery, first preserve the current state and investigate the incident. Restore into a separate test project using an authorized administrator and the matching Firestore types. Compare record counts and access rules, then obtain Owner approval for any production changes. There is no automatic production restore. Plan separate authorized exports for authentication, nested collections and media. Provider-managed exports or storage can incur charges; check pricing before enabling them.

## 5. Controlled launch
Review real-device results and unresolved failures. Start with a small group in Jaipur, monitor support reports, failed uploads and notification delivery, and pause promotion if problems appear. Expand after the Owner signs off. Social publishing remains separately consent-gated and depends on the configured renderer and provider availability. Do not send public posts during a private test.

## References
- Rajasthan RERA FAQ: https://rera.rajasthan.gov.in/GeneralFAQ
- MeitY DPDP commencement notification: https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf
- OWASP authorization testing: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Testing_Automation_Cheat_Sheet.html
