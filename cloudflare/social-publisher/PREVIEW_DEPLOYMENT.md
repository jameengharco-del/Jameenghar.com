# Preview Worker deployment

This branch deploys the social publisher to the isolated Cloudflare Worker `jameenghar-social-publisher-preview`.

Cloudflare Workers Builds should use this branch and the `/cloudflare/social-publisher` root directory. The Wrangler config keeps `PUBLISHING_ENABLED` set to `false` and labels the environment `preview`.

Do not connect this preview Worker to production routes or enable publishing while the social publisher adapters and approval workflow remain incomplete.
