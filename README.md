# Naples List

Curated Naples, FL local guide, home-services directory, Wednesday newsletter archive, and Naples List Studio.

## Develop

```bash
npm install
npm run dev
```

## Verify

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```

## Optional environment variables

- `ADMIN_ACCESS_KEY` — when set, `/admin` requires this key. Mutating Studio APIs also accept `Authorization: Bearer <ADMIN_ACCESS_KEY>`. When unset, Studio stays open with a preview banner so Vercel previews remain inspectable.
- `BLOB_READ_WRITE_TOKEN`: private Vercel Blob store token. When set, Studio persists vendors, exceptions, decisions, rules, weights, interactions, ideas, applications, and newsletter signups to `ops/napleslist-state.json`, the private Demand Radar matrix to `ops/demand-radar.json`, Studio relationships to `ops/relationships.json`, and private vendor decision-maker enrichment to `ops/vendor-decision-makers.json`. When unset, the in-memory seed store is used for local dev and CI.
- `RELATIONSHIPS_WEBHOOK_URL` / `RELATIONSHIPS_WEBHOOK_SECRET`: optional Relationship Manager webhook. Studio POSTs `contact_added`, `touch_logged`, and `followup_requested` from authenticated `/api/relationships` routes. When the secret is set, requests include `Authorization: Bearer`. A webhook error never blocks the Studio save.
- `GROK_WEBHOOK_URL` / `GROK_WEBHOOK_SECRET` — signed Grok Bot webhook. Studio POSTs `X-NaplesList-Signature: t=<unix>,v1=<hmac>` for approve, reject, standing rules, scoring weights, logged interactions, Stripe checkout/payment-failure events, `save_hey_draft` (so Grok Bot can run `hey compose --draft` and post `heyDraftUrl` back to `/api/agent-callback`), the Test Grok Bot Link ping, public quote/application/claim leads, and newsletter signups. If the webhook is unset or returns an error, public forms still succeed and the API reports the webhook status.
- `STRIPE_WEBHOOK_SECRET` — verifies `POST /api/stripe-webhook` (`https://napleslist.com/api/stripe-webhook`). The handler records subscriptions, updates MRR, and syncs matched vendors.
- `NEXT_PUBLIC_STRIPE_LINK_FOUNDING_MONTHLY` / `NEXT_PUBLIC_STRIPE_LINK_FOUNDING_ANNUAL` / `NEXT_PUBLIC_STRIPE_LINK_PREFERRED_MONTHLY` / `NEXT_PUBLIC_STRIPE_LINK_ANCHOR_MONTHLY` / `NEXT_PUBLIC_STRIPE_LINK_ANCHOR_STANDARD_MONTHLY` / `NEXT_PUBLIC_STRIPE_LINK_SPONSOR_MONTHLY` — live Stripe Checkout links on `/for-vendors`. When unset, those CTAs fall back to the application form.
- Beehiiv and Supabase keys can be added later.

Private vendor source files (`data/vendors.*`) stay gitignored. Public seed data lives in `src/data/vendors.ts` and contains no personal emails or private notes.

Demand Radar prospect lists stay out of GitHub. Upload the private DataForSEO matrix through Studio or `POST /api/demand-radar`; Studio stores it in private Vercel Blob at `ops/demand-radar.json`. Incoming play labels are normalized to Priority Anchor & Lead Rental, Fast-Start Preferred & Lead Rental, or Established / High-Competition.

Private decision-maker enrichment (owner names, direct emails, personalization hooks) also stays out of GitHub. Upload through Studio Settings or `PUT /api/vendors/decision-makers` (admin auth required); Studio stores it in private Vercel Blob at `ops/vendor-decision-makers.json`. Accepts `{ records: [...] }` or `{ vendors: [...] }`.

See [HANDOFF.md](HANDOFF.md) for the recovered export.
