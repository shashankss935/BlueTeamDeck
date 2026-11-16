import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // TypeScript errors now FAIL the build (quality gate — was ignoreBuildErrors: true).
  // Keep `npx tsc --noEmit` clean before committing.
  reactStrictMode: false,
  // The socket.io engine proxy lives at /engine/[[...path]] — the engine.io
  // client always requests "/engine/" (with trailing slash), which Next would
  // otherwise 308-redirect on every poll. Keep the URL as-is.
  skipTrailingSlashRedirect: true,
  // The floating dev-tools "N" button overlaps the sidebar footer in the
  // preview — hide it for a clean enterprise look.
  devIndicators: false,
  // v78 resume layer: pdf-parse (v1.1.1, pure Node) must stay OUT of the
  // server bundle. Bundling it drags pdfjs-dist (browser-only globals +
  // a 3.9MB worker chunk) into the server build — that chunk OOM-killed
  // the standalone server at boot (77GB virtual, kernel oom-kill).
  // Externalized, the route require()s the real CJS package at runtime.
  serverExternalPackages: ["pdf-parse"],
};

export default nextConfig;
