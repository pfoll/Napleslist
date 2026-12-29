# PostHog: exclude internal and QA traffic

Naples List hard-excludes internal and automation traffic in the browser client.
Pageviews and custom events are not captured for those sessions. Use the
PostHog person/property filter below as a defense-in-depth dashboard filter.

## Client exclusion signals

Any of these mark traffic as internal and opt out of capturing:

- Studio unlock (`POST /api/admin/session`) sets cookies `nl_internal_session=1`
  and `nl_analytics_opt_out=1`, and the lock screen writes matching localStorage
  keys (`nl_internal`, `nl_analytics_opt_out`).
- Query flags `?internal=1` or `?nl_internal=1` (persisted to localStorage).
- User agents matching HeadlessChrome, Lighthouse, Playwright, and other bots.
- Hostnames ending in `.vercel.app` (preview deployments).

When internal, the client registers PostHog person properties:

- `is_internal = true`
- `internal = true`

## Recommended PostHog filter

Exclude events where:

```text
properties.is_internal ≠ true
AND properties.internal ≠ true
```

Or, in the insights filter UI:

1. Add filter: Person property `is_internal` is not `true`
2. Add filter: Event property `internal` is not `true`

Apply the same filters on funnels, trends, and session replay (recording stays
disabled in the client regardless).

## Verification

Unit coverage lives in `src/lib/posthog-client.test.ts` and
`src/lib/release-1.test.ts` (internal traffic helpers).
