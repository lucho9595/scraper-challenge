import axios from "axios";

export type IpInfo = {
  ip: string;
  countryCode: string;
  countryName: string;
};

export type PeruNetworkCheck = {
  requirePeruIp: boolean;
  ipInfo: IpInfo | null;
};

export async function detectPublicIp(): Promise<IpInfo | null> {
  try {
    const response = await axios.get("https://ipapi.co/json/", { timeout: 8_000 });
    const data = response.data as {
      ip?: string;
      country_code?: string;
      country_name?: string;
    };

    return {
      ip: data.ip ?? "unknown",
      countryCode: data.country_code ?? "unknown",
      countryName: data.country_name ?? "unknown"
    };
  } catch {
    return null;
  }
}

export function assertPeruNetworkIfRequired(check: PeruNetworkCheck): void {
  if (!check.requirePeruIp) {
    return;
  }

  if (check.ipInfo?.countryCode?.toUpperCase() === "PE") {
    return;
  }

  const detected = check.ipInfo
    ? `${check.ipInfo.countryName} (${check.ipInfo.countryCode}) - ${check.ipInfo.ip}`
    : "unknown";

  throw new Error(
    `The pj target requires network egress from Peru. Detected IP: ${detected}. ` +
      "Connect to a Peruvian VPN or configure HTTPS_PROXY/HTTP_PROXY, or set REQUIRE_PERU_IP=false for development."
  );
}
