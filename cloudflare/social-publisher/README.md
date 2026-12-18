# JameenGhar Social Publisher — Foundation

## Current automatic workflow

The Owner reviews the original video, photos, and public facts and explicitly
opts in to public delivery for the selected Facebook, Instagram, and YouTube
accounts when approving a real property. LinkedIn and demo listings remain
blocked. The Owner dashboard runs the local renderer, verifies the approved
source and facts again, and performs read-only provider preflights before
dispatching. YouTube is public only with the explicit consent recorded for
that job. Older jobs without consent are never automatically published.

Keep the Owner dashboard open and the free JameenGhar Renderer running on
the Owner Mac while jobs are processed. A failed or uncertain delivery stops
the workflow. Check the platform before retrying. Provider credentials remain
in Cloudflare secrets. No paid service or billing change is required by this
workflow. Provider quotas and availability still apply.

The historical sections below describe earlier foundation and preview
setup. The production configuration enables the consent-gated workflow.

Branch: `feature/social-publisher-foundation-20261201`

## Current status

This is a **verification + preflight foundation**, not a live social publisher. It deliberately cannot publish to Facebook, Instagram, YouTube, or LinkedIn.

The current Smart Matching approval workflow creates `socialPublishing/{marketplacePropertyId}` records after Owner approval and public website publication. Those records remain in `awaiting_renderer` because the no-cost, commercially permitted video rendering + mandatory AI voice-over pipeline is not yet implemented.

## Safety requirements

- Never publish a pending or rejected property.
- Publish only after the Owner explicitly selects **Approve & Publish** and the public website listing is live.
- Use only public-safe listing facts and the public property URL.
- Never expose owner/broker phone, email, private proof documents, exact address, exact map pin, coordinates, or private notes.
- Use the seller/broker's original property video as the source. Do not invent or replace property footage.
- Require a verified vertical 9:16 output, up to 60 seconds, with at least 15 seconds where source footage permits, JameenGhar branding, public property URL, mandatory AI voice-over describing only verified facts, and a successful privacy preflight.
- No background music. Do not use paid rendering/TTS services or enable recurring charges. If a free, commercially permitted route is unavailable, keep the job blocked.
- Keep platform credentials in Cloudflare Worker secrets only. Never commit tokens or expose them to browser JavaScript.
- Track each platform independently and use idempotency to prevent duplicate posts.

## Worker configuration

Set these non-token Worker variables before testing:
- `FIREBASE_PROJECT_ID` = `jameenghar-ffdfd`
- `FIREBASE_API_KEY` = the Firebase Web API key already used by the JameenGhar website (public configuration value; never use a service-account private key here).
- `META_PAGE_ID` = confirmed JameenGhar Facebook Page ID `1467068986494076`
- `META_INSTAGRAM_USER_ID` = confirmed Instagram Professional account ID `17841430214352696`
- `META_ACCESS_TOKEN` = Meta User Token secret
- `META_PAGE_ACCESS_TOKEN` = separately obtained Facebook Page Access Token secret (must resolve `/me` to the confirmed Page)

The Meta readiness endpoint requires two separate Cloudflare secrets: `META_ACCESS_TOKEN` (User Token, for granted-scope and linked-asset checks) and `META_PAGE_ACCESS_TOKEN` (Page Access Token, independently checked via the Page-token `/me` identity). It verifies the Facebook Page name/ID and that the Page's `instagram_business_account` points to the confirmed Instagram account. Both tokens are kept server-side, never returned, and never used to publish by this readiness endpoint.

The `/verify-approved` route validates the Firebase ID token against Firebase Identity Toolkit and requires the fixed Owner/Admin UID used by `firestore.rules`. It then reads the marketplace property, Owner-only proof record, public property document, and social queue using the caller's Firebase ID token. It cross-checks the Owner-reviewed private proof, the public listing's approval and original video, and the social queue's property/video references. It returns only typed allowlisted public listing fields and the original approved video reference. It never writes Firestore or publishes.

The Meta readiness-only check verifies the confirmed Facebook Page and linked Instagram Professional account using a separate User Token and Page Access Token. The Page token must independently resolve `/me` to the confirmed Page ID/name. The Instagram query requests only verified `id` and `username`; the Facebook Page query requests `id,name,instagram_business_account`. The live Graph API test rejected Instagram `account_type`, so the route must not request that field. It checks `pages_show_list`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`, and `pages_read_engagement`. `pages_manage_posts` is required before the Facebook Page adapter can publish; this readiness check still never publishes. No platform publishing code is enabled.

## Worker endpoints

### `GET /health`

Returns service health and confirms `publishingEnabled: false`.

### `POST /verify-approved`

Requires `Authorization: Bearer <Firebase ID token>` and JSON containing `marketplacePropertyId`. Verifies the fixed Owner/Admin Firebase UID, active marketplace status, approved proof status, Owner review UID, private proof record, published public property document, and matching social queue. It returns a public-safe field allowlist plus the original ImageKit video URL. It does not modify Firestore or publish. The current website document does not expose a verified canonical property-detail URL, so the route does not invent a property URL.

### `POST /preflight`

Requires `Authorization: Bearer <SOCIAL_PUBLISHER_SECRET>`.

Accepts a strict public-safe payload. It returns a blocked/pending state unless all of the following are present:
- `ownerApproved: true`
- `websitePublished: true`
- `propertyId`
- `propertyUrl` (HTTPS on `jameenghar.com` or `www.jameenghar.com`)
- `publicData` (exact allowlist of typed public fields; nested/unknown fields rejected)
- `renderedVideoUrl` (HTTPS on the approved ImageKit host)
- `audioVoiceoverVerified: true`
- `privacyPreflightPassed: true`

Even when preflight passes, the endpoint returns `ready_for_platform_integration`; it does not publish. The flags are not authoritative proof of approval. Before enabling publishing, the caller must be a trusted server-side workflow that verifies the Firestore approval/publication state directly. Never call this endpoint from a public browser.

## Implemented in this branch

- Firebase Identity Toolkit validation for the fixed Owner/Admin UID.
- Firestore read-only verification of the marketplace listing, Owner-only proof record, public published property, and social queue.
- Public field allowlist and original ImageKit source-video reference retrieval.
- Preflight-only endpoint with exact public-field allowlist, strict value types, official-domain property URLs, and exact ImageKit host checks.\n- Meta Instagram credential readiness-only endpoint with account ID/username and granted publishing permission verification; no publishing calls.
- Node safety tests, including a mocked full Owner-approval/Firestore verification flow.
- Firestore Emulator integration tests for the Owner's atomic approval batch: verifies marketplace + private-proof approval, public listing creation, and social queue creation; also verifies a non-Owner is denied and no partial writes remain.
- GitHub Actions runs both the Node safety suite and Firestore Emulator integration suite. The latest workflow run completed successfully: `46601941592`.

## Read-only connector credential checks

- `POST /connectors/readiness` requires the fixed Firebase Owner/Admin ID token and checks the configured YouTube channel and LinkedIn organization. It never creates a video or post. YouTube uses `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN`, and `YOUTUBE_CHANNEL_ID` as Cloudflare secrets/variables. LinkedIn uses `LINKEDIN_ACCESS_TOKEN` as a Cloudflare secret and `LINKEDIN_ORGANIZATION_ID` plus `LINKEDIN_VERSION` (YYYYMM) as variables. Keep values out of GitHub and browser code. Missing credentials return `not_configured`; failed provider checks stay blocked.

## Not yet implemented

1. A trusted, authenticated server-side invocation from the Owner approval workflow (the current verification route is callable by the signed-in fixed Owner, but is not yet wired to a production queue trigger).
2. Connect the local `media/` renderer to the authenticated approval workflow. It currently accepts manually supplied approved videos and public facts.
3. A reviewed Owner-authorized publishing endpoint, persistent per-platform idempotency, retry isolation, and Owner Dashboard status integration.
4. A genuine offline AI voice-over + video renderer that produces and validates the approved vertical output.
6. A production-like end-to-end test using the actual signed-in Owner account and an isolated, non-public test listing. The Firestore Emulator tests validate security rules and the atomic batch, while `/verify-approved` currently has mocked Identity Toolkit/Firestore tests; live Firebase authentication and real Firestore reads have not yet been exercised.

## Adapter implementation status (2026-12-17)

`platform-adapters.js` now contains isolated, mock-testable upload functions for Facebook Reels, Instagram Reels, YouTube video uploads, and LinkedIn organization video posts. YouTube sets privacy explicitly to `private`. The functions are intentionally not imported into the Worker request router; the Worker continues returning `publishingEnabled: false`. The tests inject fake network responses and create no provider media or posts. These functions are implementation groundwork, not a verified live integration.

An Apple Silicon Mac setup and local renderer are available in `media/`. Run `bash media/setup-mac.sh`, then `media/venv/bin/python media/studio.py`. The local tool generates Kokoro narration and a branded vertical MP4 from an original video. It does not upload or publish. A local synthetic video render was verified with an audio track. Review real footage for private details before any publication.

LinkedIn company page ID `144259707` is configured as a non-secret preview variable. LinkedIn API application creation still requires the account owner to personally agree to LinkedIn's API terms. LinkedIn and YouTube credentials are not set; provider OAuth and access review remain required before readiness can pass.

## Deployment

Do not deploy this Worker to Production yet. Review and test this feature branch first. Do not modify the repository `main` branch or the existing live Worker until the Owner approves a tested deployment.

The newly generated Meta token must remain private. Do not put it in this repository or send it in chat. Add credentials only as Cloudflare Worker secrets after the final adapter names and token type have been verified.


## Official channel onboarding checklist (before adapters)

No channel is assumed to exist or be authorized. Keep every channel in `not_connected` / blocked state until its official account and API access are verified.

### Facebook + Instagram (Meta)
- Owner-verified IDs: Business Portfolio `1467080753159566`; Facebook Page `1467068986494076` (`Jameenghar.com`); Instagram Professional account `17841430214352696` (`jameenghar.co`). This supersedes the older Page ID previously noted in project context.
- The `me/accounts` edge returned no entries, while the Business Portfolio `owned_pages` edge successfully returned this Page and linked Instagram account. Use the verified portfolio route for asset discovery.
- Confirm the official JameenGhar Facebook Page exists and the user can administer it.
- Confirm Instagram `jameenghar.co` is Professional (Business or Creator) and correctly linked to the intended Facebook Page / Meta Business portfolio.
- Verify the Meta app's required publishing permissions and the exact Page ID + Instagram Professional Account ID through the official Meta account flow.
- Only after the adapter is implemented, store the verified Page/system-user credential and required identifiers as Cloudflare Worker secrets/variables. Never paste access tokens into GitHub, source files, screenshots, or chat.

### YouTube Shorts
- Confirm the official JameenGhar YouTube channel and that the channel owner can complete Google OAuth consent.
- Enable YouTube Data API for the Google Cloud project used by the integration and verify the project's upload quota / API access.
- After the upload adapter is implemented, store OAuth client credentials and refresh token as Cloudflare secrets. Do not share them in chat.

### LinkedIn
- Confirm the official JameenGhar LinkedIn Company Page exists and the integration owner has the required Page administrator role.
- Confirm the app has the approved organization-posting product/permissions and obtain the exact organization URN through the official LinkedIn flow.
- Only then store the verified organization credential as a Cloudflare secret. Do not paste tokens into chat or GitHub.

### Owner confirmation required
Before implementing or enabling any adapter, the Owner must confirm which official accounts are ready. If a channel is not ready, leave only that channel disabled; do not block other independently verified channels. Never create fake account IDs or use personal profiles as substitutes for official company assets.


## Owner-provided account readiness update (2026-12-01)

The Owner has confirmed that the official JameenGhar Facebook Page, YouTube Channel, and LinkedIn Company Page already exist, and that a platform token has been generated. The previously configured Instagram Professional account is `jameenghar.co`.

This confirmation does not by itself establish that every platform has a valid publishing credential. The known Meta setup in the project context is an Instagram Unified Login token flow with `instagram_basic`, `instagram_manage_messages`, and `instagram_content_publish`; verify the token's actual product/permission set and target account before using it. Do not assume it authorizes Facebook Page publishing or the YouTube/LinkedIn APIs.

Before adapter activation:
- Confirm which platform(s) the generated token belongs to (Meta/Instagram, YouTube OAuth, LinkedIn).
- Verify account/page identifiers and permissions through each provider's official API.
- Store each credential only as a Cloudflare Worker Secret after its adapter is implemented.
- Do not store raw tokens in GitHub or expose them in logs, chat, or browser code.
- Keep posting disabled until a private/unlisted test upload or post has been explicitly authorized and verified.


## Production deployment

The Cloudflare Worker named `jameenghar-social-publisher-preview` also serves the stable production endpoint used by the Owner dashboard. Set its production build branch to `main`, root directory to `/cloudflare/social-publisher`, and deploy command to `npx wrangler deploy`. Preview builds must keep publishing disabled. Keep all credentials in Cloudflare secrets.

Automatic public posts require the Owner's explicit per-listing public-sharing consent, a matching approved source and public facts, a rendered AI voice-over video, and successful platform preflight. The Owner dashboard and local renderer must be running. LinkedIn remains disabled. Verify the stable endpoint's `/health` after deployment. An approved real listing is needed for a final live end-to-end test.
