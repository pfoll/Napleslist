# Ops storage math (Upstash Redis Free)

Assumptions for a light production pattern on **Upstash Redis Free**
(`napleslist-studio`, iad1) after this PR:

| Signal | Assumed monthly volume |
| --- | ---: |
| Public HTML hits (`/`, `/services`, categories, profiles, neighborhoods) | 90,000 |
| Public crawler hits (sitemap, llms, bots) | 30,000 |
| Public POSTs (`/api/applications`, `/api/newsletter`, `/api/vendor-events`) | ~6,000 |
| Studio page loads (`/admin*`) | 3,000 |
| Studio API reads | 6,000 |
| Studio mutations | 400 |
| Stripe webhooks (checkout / subscription / invoice / refund / dispute) | ~60 |

Public pages use the published seed catalog via `unstable_cache` / ISR and make
**zero** OpsStore calls. Studio + sync + billing use Upstash REST commands
counted below. Preview / local have no `KV_REST_API_*` and stay on memory.

## Command accounting

Each Upstash REST call counts as one command (GET / SET / EXISTS / SETNX /
INCRBY / MGET / EXPIRE). Ops JSON values are gzip+base64 under `ops:v1:<key>`.

| Path | Commands per request | Monthly cmds |
| --- | ---: | ---: |
| Public HTML / crawlers | **0** | **0** |
| Public POST rate limit (INCR, plus EXPIRE only when count===1) | **1–2** | ≈ 6,000–12,000 |
| Studio page (state + DMs + radar + relationships + launch; 60s TTL cache) | ≤5 gets cold; ~1 amortized warm | ≈ 3,000–9,000 |
| Studio API reads (TTL warm) | ≤1 | ≈ 2,000–6,000 |
| Studio mutations | 1 get (if cold) + 1 set | 400 × 2 = **800** |
| Usage flush (INCRBY + EXPIRE, ≤1 / 5 min) | 2 | ≈ 288 / day × 30 ≈ **8,640** |
| Stripe webhook (SETNX claim + optional GET duplicate + markProcessed GET/SET + 0–2 ops-state get/set) | ≈ 3–7 | 60 × 5 ≈ **300** |
| Stripe reconcile cron (daily: GET checkpoint + N SETNX/GET for missing ledger rows; ~200 listed objects worst case) | ≈ 50–400 | ≈ **3,000–12,000** |
| Ops sync import/export (rare) | ≈ 5–15 | ≈ **50** |
| **Total (conservative)** |  | **≈ 31,000–52,000 / month** |
| **Daily estimate** |  | **≈ 1,000–1,700 cmds / day** |

### Public POST rate-limit detail

Each guarded public POST (`/api/applications`, `/api/newsletter`,
`/api/vendor-events`) runs a fixed-window Upstash counter:

1. `INCR ops:v1:ratelimit:<bucket>:<ip>:<window>` — **1**
2. On the first hit of that hour window (`count === 1`): `EXPIRE` — **+1**

Steady-state cost is **1 command per POST**, **2** on the first request from
that IP in the window. Assumed volume is ~200 public POSTs/day (vendor profile
views dominate; quote, claim, and newsletter submits are a small share), or
about **6,000 POSTs/month**. That is **≈ 6,000–12,000 cmds/month** and
**≈ 200–400 cmds/day**. Applications and newsletter share a 20/hour/IP cap;
vendor-events use a higher 200/hour/IP cap so ordinary browsing still records
ROI counters. Preview / local / tests use the in-memory fallback and spend
**0** Redis commands.

### Stripe webhook detail (counted in the daily estimate)

Per handled event, typical sequence:

1. `SET` NX + EX — durable claim (`ops:v1:billing:event:<id>`) — **1**
2. On duplicate: `GET` — **+1**, then 200
3. On process: Studio `GET`/`SET` of `ops:v1:napleslist-state` when OpsStore is configured — **1–2**
4. `GET` + `SET` to mark the billing event processed — **2**

Worst case ≈ **7** commands for a paid subscription checkout that also patches a vendor. At ~2 webhooks/day that is well under **20 cmds/day**.

## Free tier headroom

Upstash Free allows **500,000 commands / month**. The conservative estimate
(~31k–52k) is about **6–10%** of that budget. Keep public pages on seed/ISR so
crawl traffic never touches Redis. Public POSTs spend only the 1–2 rate-limit
commands above, plus OpsStore get/set when a quote, claim, application, or
newsletter signup is stored. Usage counters live under
`ops:v1:usage:<YYYY-MM-DD>` (America/New_York) with a 40-day TTL and are
surfaced on `/api/admin/storage-health`.

## Backend selection

- Production: `KV_REST_API_URL` + `KV_REST_API_TOKEN` → `ops-backend-upstash`
- Preview / local / tests: memory (`ops-backend-memory`)
- Vercel Blob implementation remains unused (`ops-backend-vercel-blob.ts`)
- Tests and e2e throw if `KV_REST_API_URL` points at a real Upstash host unless
  `NL_ALLOW_REAL_UPSTASH=1`

## Related

Supersedes the Hobby Blob math in `blob-ops-math.md` for the ops path. Blob
recovery notes remain in `blob-recovery.md` for historical suspended-Blob
context.
