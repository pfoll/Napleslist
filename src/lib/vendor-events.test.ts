import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { POST } from "../app/api/vendor-events/route";
import { resetRateLimitForTests } from "./rate-limit";
import {
  getVendorBySlug,
  getVendorEvents,
  incrementVendorEvent,
} from "./store";
import { applyVendorEvent, emptyVendorEventCounters } from "./vendor-events";

afterEach(() => {
  resetRateLimitForTests();
});

describe("vendor event counters", () => {
  it("increments each ROI counter and stamps lastEventAt", () => {
    let counters = emptyVendorEventCounters("v19");
    counters = applyVendorEvent(counters, "v19", "profile_views", "2026-12-28T00:00:00.000Z");
    counters = applyVendorEvent(counters, "v19", "call_clicks", "2026-12-28T00:01:00.000Z");
    counters = applyVendorEvent(counters, "v19", "website_clicks", "2026-12-28T00:02:00.000Z");
    counters = applyVendorEvent(counters, "v19", "quote_requests", "2026-12-28T00:03:00.000Z");
    assert.equal(counters.profile_views, 1);
    assert.equal(counters.call_clicks, 1);
    assert.equal(counters.website_clicks, 1);
    assert.equal(counters.quote_requests, 1);
    assert.equal(counters.lastEventAt, "2026-12-28T00:03:00.000Z");
  });

  it("persists increments against a live store vendor", async () => {
    const vendor = await getVendorBySlug("catalyst-air-conditioning");
    assert.ok(vendor);
    const before = await getVendorEvents(vendor.id);
    await incrementVendorEvent({
      vendorSlug: vendor.slug,
      eventType: "profile_views",
    });
    await incrementVendorEvent({
      vendorId: vendor.id,
      eventType: "call_clicks",
    });
    const after = await getVendorEvents(vendor.id);
    assert.equal(after.profile_views, before.profile_views + 1);
    assert.equal(after.call_clicks, before.call_clicks + 1);
    assert.ok(after.lastEventAt);
  });

  it("accepts a public POST and rejects unknown vendors or event types", async () => {
    const ok = await POST(
      new Request("http://napleslist.test/api/vendor-events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendorSlug: "catalyst-air-conditioning",
          eventType: "website_clicks",
        }),
      }),
    );
    assert.equal(ok.status, 200);
    assert.deepEqual(await ok.json(), { ok: true });

    const badType = await POST(
      new Request("http://napleslist.test/api/vendor-events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendorSlug: "catalyst-air-conditioning",
          eventType: "email_clicks",
        }),
      }),
    );
    assert.equal(badType.status, 400);

    const missing = await POST(
      new Request("http://napleslist.test/api/vendor-events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendorSlug: "not-a-real-vendor",
          eventType: "profile_views",
        }),
      }),
    );
    assert.equal(missing.status, 404);
  });
});
