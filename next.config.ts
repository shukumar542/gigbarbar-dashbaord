import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  allowedDevOrigins: ["172.30.144.1", "10.10.14.73", "localhost", "127.0.0.1"],
};

export default nextConfig;
