# Blob ops math (before / after this PR)

Assumptions for a light production pattern on Hobby Blob:

| Signal | Assumed monthly volume |
| --- | ---: |
| Public HTML hits (`/`, `/services`, categories, profiles, neighborhoods) | 90,000 |
| Public crawler hits (sitemap, llms, bots) | 30,000 |
| Studio page loads (`/admin*`) | 3,000 |
| Studio API reads | 6,000 |
| Studio mutations | 400 |

## Before (force-dynamic root + `useCache: false` + write-on-read)

Every public hit called `listPublicVendors()` → `ready()` → Blob `get` on
`ops/napleslist-state.json`. Many reads also wrote when catalog/park/founding
pitch hydration differed.

| Path | Ops per request | Monthly ops |
| --- | ---: | ---: |
| Public HTML (1 get, often +1 put write-on-read) | ~1.5 | 90,000 × 1.5 = **135,000** |
| Crawlers | ~1.5 | 30,000 × 1.5 = **45,000** |
| Studio pages (state + DMs + radar + relationships + launch ≈ 5 gets, occasional puts) | ~6 | 3,000 × 6 = **18,000** |
| Studio API reads | ~2 | 6,000 × 2 = **12,000** |
| Mutations | ~2 | 400 × 2 = **800** |
| **Total** |  | **≈ 210,800 Blob ops / month** |

Hobby quotas are easy to burn with crawl + write-on-read amplification.

## After (TTL cache + ISR/`unstable_cache` + fail-closed + no write-on-read)

| Path | Ops per request | Monthly ops |
| --- | ---: | ---: |
| Public HTML cache hit | **0** Blob | 90,000 × 0 = **0** |
| Public cache fill (60s TTL / ISR; ~1 fill / 60s / instance) | 1 get | ≈ 2 instances × 1,440 fills/day × 30 ≈ **86,400** worst case; typically far less with shared cache |
| Crawlers | 0 on cache hit | **0** |
| Studio reads inside 60s TTL | ≤1 get / resource / window | 3,000 loads × ~1 amortized ≈ **3,000** |
| Studio API reads | ≤1 get / resource / window | ≈ **2,000** |
| Mutations | 1 get (if cold) + 1 put | 400 × 2 = **800** |
| **Total (conservative)** |  | **≈ 92,200** |
| **Total (shared CDN/data cache warm)** |  | **≈ 10,000–25,000** |

### Reduction

- Conservative: 210,800 → 92,200 ≈ **56% fewer ops**
- Warm shared cache: 210,800 → ~20,000 ≈ **90% fewer ops**

Public pages no longer pay Blob on every visit. Studio is capped at one origin
read per ops key per 60s window. Writes happen only on real mutations, never on
hydrate/read.

While Blob is suspended, public pages render the in-repo published seed catalog
and do **0** Blob ops. Studio stays fail-closed (503 / banner).

## Hobby cap and the next store

Hobby includes **10,000 simple operations / month**. Exceeding that suspends
Blob for 30 days. This project is staying on the free Hobby plan.

Even the **conservative after-estimate (~92,200 / month)** is still about **9×
Hobby's 10k simple-ops cap**. The warm-cache estimate (~10k–25k) can also sit
at or above the cap once crawlers and Studio share a month. Cutting write-on-read
is necessary and not sufficient.

Ops JSON now goes through `OpsStore` (`get` / `put` / list / head, plus
`availability()`). Vercel Blob is the current implementation in
`src/lib/ops-backend-vercel-blob.ts`. A later move to Upstash Redis, Edge
Config, or Postgres should replace that one file (and the factory import in
`src/lib/ops-backend.ts`). Fail-closed Studio behavior and the public published
seed fallback stay in `blob-access.ts` / `public-vendors.ts`.

Until that swap, keep Blob traffic as low as this PR allows and treat another
Hobby suspension as expected if monthly simple ops stay near the conservative
estimate. Confirm current Hobby quotas on https://vercel.com/pricing.


> Superseded for the Upstash ops path by [`ops-storage-math.md`](./ops-storage-math.md).
