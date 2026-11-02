import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  // The socket.io engine proxy lives at /engine/[[...path]] — the engine.io
  // client always requests "/engine/" (with trailing slash), which Next would
  // otherwise 308-redirect on every poll. Keep the URL as-is.
  skipTrailingSlashRedirect: true,
};

export default nextConfig;
