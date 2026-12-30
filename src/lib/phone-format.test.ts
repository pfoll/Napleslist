import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { seedVendors } from "../data/vendors";
import { listPublicVendors } from "./store";
import { formatPublicPhone, isFormattedPublicPhone } from "./phone-format";
import { sanitizePublicVendor } from "./vendor-sanitize";

describe("public phone normalization", () => {
  it("formats 10-digit and +1 numbers as (NPA) NXX-XXXX", () => {
    assert.equal(formatPublicPhone("239-643-3278"), "(239) 643-3278");
    assert.equal(formatPublicPhone("2396433278"), "(239) 643-3278");
    assert.equal(formatPublicPhone("(239) 643-3278"), "(239) 643-3278");
    assert.equal(formatPublicPhone("+12396433278"), "(239) 643-3278");
    assert.equal(formatPublicPhone("844-843-7222"), "(844) 843-7222");
    assert.equal(formatPublicPhone("1-888-265-3247"), "(888) 265-3247");
  });

  it("leaves non-US-shaped values unchanged", () => {
    assert.equal(formatPublicPhone("ext 12"), "ext 12");
    assert.equal(formatPublicPhone(""), "");
    assert.equal(formatPublicPhone(null), "");
  });

  it("normalizes every public directory phone to (NPA) NXX-XXXX", async () => {
    const vendors = await listPublicVendors();
    assert.ok(vendors.length > 20);
    for (const vendor of vendors) {
      if (!vendor.phone) continue;
      assert.equal(
        isFormattedPublicPhone(vendor.phone),
        true,
        `${vendor.slug} phone ${vendor.phone}`,
      );
    }
  });

  it("sanitizePublicVendor applies the public phone format", () => {
    const sample = seedVendors.find(
      (vendor) => typeof vendor.phone === "string" && vendor.phone.includes("-"),
    );
    assert.ok(sample);
    const publicVendor = sanitizePublicVendor(sample);
    assert.equal(isFormattedPublicPhone(publicVendor.phone ?? ""), true);
  });
});
