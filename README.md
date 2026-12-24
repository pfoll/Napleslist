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
npm run build
```

## Optional environment variables

- `ADMIN_ACCESS_KEY` — when set, `/admin` requires this key. Mutating Studio APIs also accept `Authorization: Bearer <ADMIN_ACCESS_KEY>`. When unset, Studio stays open with a preview banner so Vercel previews remain inspectable.
- `BLOB_READ_WRITE_TOKEN` — private Vercel Blob store token. When set, Studio persists vendors, exceptions, decisions, rules, weights, interactions, ideas, applications, and newsletter signups to `ops/napleslist-state.json`. When unset, the in-memory seed store is used for local dev and CI.
- `GROK_WEBHOOK_URL` / `GROK_WEBHOOK_SECRET` — signed Grok Bot webhook. Studio POSTs `X-NaplesList-Signature: t=<unix>,v1=<hmac>` for approve, reject, standing rules, scoring weights, logged interactions, Stripe checkout/payment-failure events, and the Test Grok Bot Link ping.
- `STRIPE_WEBHOOK_SECRET` — verifies `POST /api/stripe-webhook` (`https://napleslist.com/api/stripe-webhook`). The handler records subscriptions, updates MRR, and syncs matched vendors.
- `NEXT_PUBLIC_STRIPE_LINK_FOUNDING_MONTHLY` / `NEXT_PUBLIC_STRIPE_LINK_FOUNDING_ANNUAL` / `NEXT_PUBLIC_STRIPE_LINK_PREFERRED_MONTHLY` / `NEXT_PUBLIC_STRIPE_LINK_ANCHOR_MONTHLY` / `NEXT_PUBLIC_STRIPE_LINK_ANCHOR_STANDARD_MONTHLY` / `NEXT_PUBLIC_STRIPE_LINK_SPONSOR_MONTHLY` — live Stripe Checkout links on `/for-vendors`. When unset, those CTAs fall back to the application form.
- Beehiiv and Supabase keys can be added later.

Private vendor source files (`data/vendors.*`) stay gitignored. Public seed data lives in `src/data/vendors.ts` and contains no personal emails or private notes.

See [HANDOFF.md](HANDOFF.md) for the recovered export.
