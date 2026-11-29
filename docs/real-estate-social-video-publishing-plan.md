# JameenGhar Real Estate — Approved Property Video Publishing

Status: implementation plan; not deployed.

## Confirmed product requirements

- Scope is Real Estate only. WhatsApp Community and WhatsApp posting are out of scope.
- Intended publish destinations: official JameenGhar Facebook Page, Instagram Professional account (Reel), YouTube channel (Shorts), and LinkedIn Company Page. User currently has personal Facebook, Instagram, and LinkedIn IDs but says the business Page/Company Page assets do not yet exist. YouTube channel status is still unconfirmed.
- Use the exact original property video uploaded by the Seller/Broker. Do not generate replacement property footage.
- Create one vertical 9:16 edit, 15–30 seconds where the source footage permits.
- Add JameenGhar logo/branding, concise property highlights, and the public JameenGhar property URL.
- Audio: no background music. A professional AI voice-over is mandatory and must describe only verified listing facts. Very subtle instrumental transition/intro effects may be used, but no song/music bed and never at a level that masks the voice.
- Do not publish until Owner/Admin has verified the listing and explicitly selected Approve & Publish.
- Public output must not expose owner/broker phone, email, private proof documents, exact address, or exact map pin.
- Target operating cost is ₹0. Do not enable paid APIs, subscriptions, or paid rendering/TTS services. If a genuinely free, commercially permitted component is unavailable or its quota is exhausted, stop and show a blocked/pending state; never silently incur a charge.
- Record the licence/source for any sound effect and confirm commercial use is allowed before use.

## Required workflow

1. Seller/Broker submits the property and original video. Submission remains private and pending.
2. Owner reviews the original video, photos, declared Owner vs Consultant/Broker category, and private proof.
3. On explicit Approve & Publish, publish the approved property on JameenGhar and create one idempotent video-production job.
4. Validate source video and prepare a 9:16, 15–30 second edit from the same source video.
5. Add logo, safe highlights, public property URL, mandatory AI voice-over, and optional subtle licensed instrumental effects.
6. Run a privacy/content preflight on the rendered video and caption. Block if contact details, exact pin, proof, unsupported claims, or missing audio are detected.
7. Deliver independently to Instagram, YouTube, and LinkedIn. Track per-platform status, external post ID/URL, attempts, and last error. Retry only failed destinations without duplicating successful posts.
8. Owner Dashboard displays processing and delivery states. Never label a post Published until the platform confirms success.

## Dashboard states

- awaiting_owner_approval
- approved_awaiting_render
- voiceover_pending
- rendering
- preflight_blocked
- ready_to_publish
- publishing
- Per platform: awaiting_account_connection, queued, published, retryable_failed, permanent_failed, not_selected

## Current codebase findings (branch review)

- smart-matching.html already accepts two property photos, an original video (up to 60 seconds / 10 MB), and a private proof document. Owner approval currently copies the source video URL into a public properties/smart_* record.
- The Smart Matching social queue currently creates awaiting_connection records only. There is no renderer, AI voice-over, or delivery worker yet.
- The normal public index.html property submission form currently uploads 4–10 photos and saves a seller/landlord lead; it does not collect an original property video. The normal CRM Owner Dashboard reviews these leads separately.
- Therefore implementation must unify/cover both Seller/Broker entry paths (normal website/CRM lead and Smart Matching) before claiming the feature is complete.
- Existing branch UI includes Facebook and WhatsApp options; remove these from the final Real Estate social workflow. The requested channels are Facebook, Instagram, YouTube, and LinkedIn.

## Engineering gates before release

- Choose a no-cost, commercially licensed browser/server video-rendering approach and prove it can produce a real MP4 with the original footage, logo, captions, and voice track.
- Prove AI voice generation is free for the intended volume and commercially permitted. Browser-native TTS must not be assumed exportable or licensed for commercial redistribution without verification.
- Keep credentials in server-side secrets only; never in HTML, Firestore documents, or client logs.
- First create/prepare the official business assets: create a Facebook Page from the existing Facebook ID; convert the existing Instagram profile to a Professional Business account and connect it to the Facebook Page; create a LinkedIn Company Page from the existing LinkedIn ID; confirm whether a JameenGhar YouTube channel already exists or create one. Then verify platform account types, OAuth scopes, app review/authorization requirements, media specifications, quotas, and publishing responses for each destination.
- Instagram publishing requires an eligible Professional account and Meta publishing authorization; media must meet supported Reel specifications.
- Test owner-only approval, privacy screening, retries/idempotency, platform failure isolation, and no-cost quota exhaustion.
- No production deployment or merge to main until the Owner reviews and approves the tested branch.
