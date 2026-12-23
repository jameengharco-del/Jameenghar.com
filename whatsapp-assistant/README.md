# JameenGhar guided support

The website widget runs entirely in the browser. It recognizes common English, Hindi and Hinglish topics using local rules and a small locally trained Naive Bayes intent classifier. It has no paid AI API, does not send chat text to a server and does not run a generative language model.

- Buyer guidance opens the existing requirement form or Buyer Dashboard.
- Seller guidance opens the Seller Dashboard or a basic listing preparer. The preparer stores only basic details in sessionStorage for up to 30 minutes on the same browser tab. After sign-in the seller can choose to apply them to empty or unchanged inputs. Photos, private proof, passwords and exact pins stay in the secure form. No listing is published by the assistant.
- Continue on WhatsApp opens a prefilled conversation with the JameenGhar business number. The visitor must send it.

## Optional WhatsApp Cloud API webhook

The worker is supplied as a separate, unprovisioned integration. It is not connected to Meta by publishing this repository. Its default is **REPLIES_ENABLED=false**. It never sends templates or proactive messages. It only replies to signed, recent inbound messages for the configured phone number. Media is directed to the secure form. It offers an email escalation path and honors STOP / START with a KV binding.

Before any live activation, confirm eligibility and number coexistence in Meta Business Manager, applicable service-message pricing and current free allowance, Cloudflare plan quotas and any provider costs. Meta pricing can change and free service allowances are finite. Do not enable replies if a zero-cost guarantee cannot be maintained. No paid plan, paid API, template or billing is enabled by this code.

For an authorized setup, deploy this directory as a separate Worker, configure a private KV binding named WA_STATE for opt-out and deduplication, and set WA_APP_SECRET, WA_VERIFY_TOKEN and WA_ACCESS_TOKEN as Worker secrets. Configure WA_PHONE_NUMBER_ID and WA_GRAPH_VERSION to the actual supported version. Set the Meta webhook to /webhook and subscribe to messages. Keep replies disabled until pricing and account permissions are verified. KV deduplication is best effort and is not a transactional rate limiter. Before production activation, add durable idempotency and operational monitoring within approved limits.

No automatic group enrollment, marketing, contact sharing, outbound notifications or AI-generated listing approval is performed. Users choose whether to contact support. Private account actions remain behind existing sign-in and verification.

## Tests

Run `node --test scripts/test-whatsapp-assistant.mjs` from the repository root. Tests use fake messages and no external services.
