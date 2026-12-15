import type { NextConfig } from "next";
const config: NextConfig = {
  experimental: {
    serverActions: { bodySizeLimit: "52mb" },
    // Keep private page payloads briefly in the browser's in-memory router cache.
    staleTimes: { dynamic: 30, static: 30 },
  },
};
export default config;
