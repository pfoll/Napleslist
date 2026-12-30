# Blob recovery runbook (napleslist-ops-store)

Use this when Vercel Blob access returns after a suspension, quota exceedance, or
other outage. **Do not write** until every read-only check below passes.

## Before any write

### 1. Confirm the store is active in Vercel

1. Open the Vercel project for Naples List.
2. Go to **Storage** → **Blob** → `napleslist-ops-store`.
3. Confirm status is **active** (not `limits-exceeded-suspended`).
4. Confirm `usageQuotaExceeded` is false and the Hobby/plan quota has headroom.

If the store is still suspended, stop. Raising quota or waiting for unsuspend
must finish first.

While Blob is still down, public pages keep serving the in-repo published seed
catalog (read-only). Studio and admin APIs stay fail-closed.

Ops reads and writes go through `OpsStore`. The Vercel Blob backend is
`src/lib/ops-backend-vercel-blob.ts`. A later store swap should not change
fail-closed Studio behavior or the public seed fallback.

### Latch recovery without a redeploy

The unavailable latch is not sticky for the life of the process. After the 60s
TTL, the next Blob read retries. A clean successful read clears the latch on
that warm instance. No redeploy is required for Studio to leave the unavailable
state once Blob access actually works again. Writes stay blocked until that
successful read.

### 2. Read-only existence checks

With a local machine that has `BLOB_READ_WRITE_TOKEN` for this store only, run
**reads** (get/list/head). Do not put/del.

Expected private keys:

| Key | Expect |
| --- | --- |
| `ops/napleslist-state.json` | Present; note byte size. Expect a populated vendor catalog and **about 22 decisions** (confirm exact count from the JSON). |
| `ops/vendor-decision-makers.json` | Present; **about 18 decision makers** in `records`. |
| `ops/demand-radar.json` | Present; populated radar (non-empty signals/categories). |
| `ops/relationships.json` | Present; note contact count. |
| `ops/launch-readiness.json` | Present or cleanly missing; note size if present. |

Record for each file: pathname, bytes, and the record counts you care about
(decision makers, decisions, radar rows, relationship contacts).

Admin probe (also read-only):

```bash
curl -sS -H "x-admin-key: $ADMIN_ACCESS_KEY" \
  https://napleslist.com/api/admin/storage-health | jq .
```

Expect `storageAvailable: true`, `state: "available"`, and each key’s
`present` / `size`. `recordCount` is filled only when that JSON body is already
in the server TTL cache; treat missing counts as “size-only” and verify counts
from your local read-only copies.

### 3. Private local backup before anything writes

Copy each object to a private local directory **outside the git repo**:

```text
~/napleslist-blob-backup/YYYY-MM-DD/
  napleslist-state.json
  vendor-decision-makers.json
  demand-radar.json
  relationships.json
  launch-readiness.json
```

Keep these backups until production Studio has looked correct for a full day.

### 4. Read-only admin health (no writes)

1. `GET /api/admin/storage-health` → 200, `storageAvailable: true`.
2. Logged-out request → **401**.
3. `GET /api/health` (admin) → includes storage label and does not mutate Blob.
4. Spot-check Studio Focus while storage is healthy: vendors, decision makers,
   radar, and relationships match the backup counts (18 DMs / ~22 decisions /
   populated radar).

If counts look like seed defaults (for example ~65 seed vendors and ~13 seed
exceptions with **0** decision makers), **stop**. Do not enable writes. The
runtime may still be holding a bad fallback; redeploy or recycle instances so
no warm process can put seed state.

### 5. Re-enable writes, then smoke

Only after steps 1–4:

1. Confirm production env does **not** set `BLOB_ALLOW_SEED_ON_MISSING=1`
   (seed-on-missing stays off in production).
2. Perform one small Studio mutation you can reverse (for example toggle a
   Launch Readiness note, then toggle back).
3. Re-read the touched key and confirm it matches the intended change, not a
   seed catalog.
4. Smoke: `/admin` loads without the storage banner, `/` and `/services` show
   the real public directory, and `GET /api/admin/storage-health` still reports
   available.

## Failure mode this runbook prevents

A suspended store caused `get()` to throw. Older loaders caught that and fell
back to in-memory seed, then later `put()` could overwrite real ops JSON with
seed/empty state. Current code **fails closed**: errors do not install seed into
`globalThis`, mutations return **503** while unavailable, and seed-on-missing
writes require an explicit env flag that defaults off in production.
