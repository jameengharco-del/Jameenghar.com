# JameenGhar lead notifications
The service is disabled by default. It never publishes properties or social posts.

To activate background notifications, provision a dedicated service account with the minimum Firestore and FCM permissions needed, store its JSON as the Cloudflare secret FIREBASE_SERVICE_ACCOUNT_JSON, and set the Web Push public key as WEB_PUSH_PUBLIC_KEY. The Firebase API key identifies the project. Configure PUSH_ENABLED only after testing. Set the deployed Worker URL in seller-push.js. Do not commit service account keys or device tokens.

The authenticated new-lead endpoint verifies that the caller created the demand. Brokers who opted in receive alerts. Property owners who opted in receive alerts for active matching listings within 2 km of the approximate demand cell. Push messages contain no buyer contact details or exact coordinates. The hourly schedule checks opted-in drafts after 24 hours of inactivity and adds one in-app reminder per elapsed day. Device delivery requires browser permission and a registered subscription. On iOS, web push requires a supported installed web app.

Use a free Cloudflare plan and check Firebase and Cloudflare quotas before activation. No billing setup is included. The initial implementation scans up to 1,000 documents per collection and fails closed above that limit. Production scale requires a durable queue and pagination. The service account grants project-level access, so restrict and rotate its key. No automatic property or social publishing is enabled by this service.
