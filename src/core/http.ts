import axios, { type AxiosInstance, type AxiosRequestConfig, type AxiosResponse } from "axios";
import { HttpsProxyAgent } from "https-proxy-agent";

export type HttpClient = {
  get: <T = string>(url: string, config?: AxiosRequestConfig) => Promise<AxiosResponse<T>>;
  post: <T = string>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ) => Promise<AxiosResponse<T>>;
  download: (url: string, config?: AxiosRequestConfig) => Promise<Buffer>;
};

export function createHttpClient(): HttpClient {
  const proxyUrl = process.env.HTTPS_PROXY ?? process.env.HTTP_PROXY;
  const jar = new Map<string, string>();
  const axiosConfig: AxiosRequestConfig = {
    timeout: 30_000,
    maxRedirects: 5,
    headers: {
      "User-Agent":
        "Mozilla/5.0 (compatible; ScraperChallenge/1.0; +https://github.com/scraper-challenge)",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
    }
  };

  if (proxyUrl) {
    const agent = new HttpsProxyAgent(proxyUrl);
    axiosConfig.httpAgent = agent;
    axiosConfig.httpsAgent = agent;
    axiosConfig.proxy = false;
  }

  const client = axios.create(axiosConfig);
  attachCookieHandling(client, jar);

  return {
    get: (url, config) => client.get(url, config),
    post: (url, data, config) => client.post(url, data, config),
    download: async (url, config) => {
      const response = await client.get<ArrayBuffer>(url, {
        ...config,
        responseType: "arraybuffer"
      });
      return Buffer.from(response.data);
    }
  };
}

function attachCookieHandling(client: AxiosInstance, jar: Map<string, string>): void {
  client.interceptors.request.use((config) => {
    const cookie = [...jar.entries()].map(([key, value]) => `${key}=${value}`).join("; ");
    if (cookie) {
      config.headers.set("Cookie", cookie);
    }
    return config;
  });

  client.interceptors.response.use((response) => {
    const setCookie = response.headers["set-cookie"];
    for (const cookie of setCookie ?? []) {
      const [pair] = cookie.split(";");
      const [key, value] = pair.split("=");
      if (key && value) {
        jar.set(key.trim(), value.trim());
      }
    }
    return response;
  });
}
