# JameenGhar Social Publisher — Foundation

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
- Require a verified vertical 9:16 output, 15–30 seconds where source footage permits, JameenGhar branding, public property URL, mandatory AI voice-over describing only verified facts, and a successful privacy preflight.
- No background music. Do not use paid rendering/TTS services or enable recurring charges. If a free, commercially permitted route is unavailable, keep the job blocked.
- Keep platform credentials in Cloudflare Worker secrets only. Never commit tokens or expose them to browser JavaScript.
- Track each platform independently and use idempotency to prevent duplicate posts.

## Worker configuration

Set these non-token Worker variables before testing:
- `FIREBASE_PROJECT_ID` = `jameenghar-ffdfd`
- `FIREBASE_API_KEY` = the Firebase Web API key already used by the JameenGhar website (public configuration value; never use a service-account private key here).

The `/verify-approved` route validates the Firebase ID token against Firebase Identity Toolkit and requires the fixed Owner/Admin UID used by `firestore.rules`. It then reads the marketplace property, Owner-only proof record, public property document, and social queue using the caller's Firebase ID token. It cross-checks the Owner-reviewed private proof, the public listing's approval and original video, and the social queue's property/video references. It returns only typed allowlisted public listing fields and the original approved video reference. It never writes Firestore or publishes.

Do not add Instagram/Facebook tokens yet. No platform publishing code is enabled.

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
- Preflight-only endpoint with exact public-field allowlist, strict value types, official-domain property URLs, and exact ImageKit host checks.
- Node safety tests, including a mocked full Owner-approval/Firestore verification flow.
- Firestore Emulator integration tests for the Owner's atomic approval batch: verifies marketplace + private-proof approval, public listing creation, and social queue creation; also verifies a non-Owner is denied and no partial writes remain.
- GitHub Actions runs both the Node safety suite and Firestore Emulator integration suite. The latest workflow run completed successfully: `46601941592`.

## Not yet implemented

1. A trusted, authenticated server-side invocation from the Owner approval workflow (the current verification route is callable by the signed-in fixed Owner, but is not yet wired to a production queue trigger).
2. Free and commercially permitted video rendering + mandatory AI voice-over pipeline, with quota-exhaustion blocking.
3. Meta publishing adapters for the official Facebook Page and Instagram Professional account.
4. LinkedIn Company Page publishing adapter and YouTube Shorts adapter.
5. Per-platform idempotency, retry isolation, external post IDs/URLs, and Owner Dashboard status integration.
6. A production-like end-to-end test using the actual signed-in Owner account and an isolated, non-public test listing. The Firestore Emulator tests validate security rules and the atomic batch, while `/verify-approved` currently has mocked Identity Toolkit/Firestore tests; live Firebase authentication and real Firestore reads have not yet been exercised.

## Deployment

Do not deploy this Worker to Production yet. Review and test this feature branch first. Do not modify the repository `main` branch or the existing live Worker until the Owner approves a tested deployment.

The newly generated Meta token must remain private. Do not put it in this repository or send it in chat. Add credentials only as Cloudflare Worker secrets after the final adapter names and token type have been verified.
