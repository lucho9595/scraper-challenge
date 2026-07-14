import { describe, expect, it } from "vitest";
import { assertPeruNetworkIfRequired } from "../src/core/network.js";

describe("assertPeruNetworkIfRequired", () => {
  it("allows non-Peru IPs when Peru access is not required", () => {
    expect(() =>
      assertPeruNetworkIfRequired({
        requirePeruIp: false,
        ipInfo: { ip: "190.1.1.1", countryCode: "AR", countryName: "Argentina" }
      })
    ).not.toThrow();
  });

  it("throws a helpful message when Peru IP is required but not detected", () => {
    expect(() =>
      assertPeruNetworkIfRequired({
        requirePeruIp: true,
        ipInfo: { ip: "190.1.1.1", countryCode: "AR", countryName: "Argentina" }
      })
    ).toThrow("requires network egress from Peru");
  });
});
