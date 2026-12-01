# JameenGhar Social Publisher — Foundation

Branch: `feature/social-publisher-foundation-20261201`

## Current status

This is a **preflight-only foundation**, not a live social publisher. It deliberately cannot publish to Facebook, Instagram, YouTube, or LinkedIn.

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

## Worker endpoints

### `GET /health`

Returns service health and confirms `publishingEnabled: false`.

### `POST /preflight`

Requires `Authorization: Bearer <SOCIAL_PUBLISHER_SECRET>`.

Accepts a strict public-safe payload. It returns a blocked/pending state unless all of the following are present:
- `ownerApproved: true`
- `websitePublished: true`
- `propertyId`
- `propertyUrl` (HTTPS)
- `publicData` (without private/contact/location keys)
- `renderedVideoUrl` (HTTPS)
- `audioVoiceoverVerified: true`
- `privacyPreflightPassed: true`

Even when preflight passes, the endpoint returns `ready_for_platform_integration`; it does not publish. The flags are not authoritative proof of approval. Before enabling publishing, the caller must be a trusted server-side workflow that verifies the Firestore approval/publication state directly. Never call this endpoint from a public browser.

## Not yet implemented

1. Server-side Firebase/Firestore verification of the approved and published property.
2. Free and commercially permitted video render + voice-over pipeline, with quota-exhaustion blocking.
3. Meta publishing adapters for the official Facebook Page and Instagram Professional account.
4. LinkedIn Company Page publishing adapter and YouTube Shorts adapter.
5. Per-platform idempotency, retry isolation, external post IDs/URLs, and Owner Dashboard status integration.
6. Automated tests for authorization, privacy filtering, approval gating, duplicate prevention, and platform failures.

## Deployment

Do not deploy this Worker to Production yet. Review and test this feature branch first. Do not modify the repository `main` branch or the existing live Worker until the Owner approves a tested deployment.

The newly generated Meta token must remain private. Do not put it in this repository or send it in chat. Add credentials only as Cloudflare Worker secrets after the final adapter names and token type have been verified.
