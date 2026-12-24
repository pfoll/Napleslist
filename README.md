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

- `ADMIN_ACCESS_KEY` — when set, `/admin` requires this key. When unset, Studio stays open with a preview banner so Vercel previews remain inspectable.
- Stripe, Beehiiv, and Supabase keys can be added later. The current store is typed TypeScript/JSON seed data behind `src/lib/store.ts`.

Private vendor source files (`data/vendors.*`) stay gitignored. Public seed data lives in `src/data/vendors.ts` and contains no personal emails or private notes.

See [HANDOFF.md](HANDOFF.md) for the recovered export.
