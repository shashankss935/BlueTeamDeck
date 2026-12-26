import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // v211: pin the turbopack workspace root to the app directory, so
  // turbopack never walks up looking for a workspace parent (in the
  // build sandbox that made .next/standalone nest under
  // <parent>/<dirname>/ and broke the postbuild step). cwd is the app
  // root for `next build` everywhere. (50x Part 4C: package-lock.json
  // removed — bun.lock is the single lockfile; this pin stays as the
  // guard that keeps the root stable on every host.)
  turbopack: { root: process.cwd() },
  // TypeScript errors now FAIL the build (quality gate — was ignoreBuildErrors: true).
  // Keep `npx tsc --noEmit` clean before committing.
  reactStrictMode: false,
  poweredByHeader: false,
  // The socket.io engine proxy lives at /engine/[[...path]] — the engine.io
  // client always requests "/engine/" (with trailing slash), which Next would
  // otherwise 308-redirect on every poll. Keep the URL as-is.
  skipTrailingSlashRedirect: true,
  // The floating dev-tools "N" button overlaps the sidebar footer in the
  // preview — hide it for a clean enterprise look.
  devIndicators: false,
  // v78: pdf-parse (v1.1.1, pure Node) must stay OUT of the
  // server bundle. Bundling it drags pdfjs-dist (browser-only globals +
  // a 3.9MB worker chunk) into the server build — that chunk OOM-killed
  // the standalone server at boot (77GB virtual, kernel oom-kill).
  // Externalized, the route require()s the real CJS package at runtime.
  serverExternalPackages: ["pdf-parse"],
  // Serverless portability (2026-12-14, generalized v71; narrowed v214):
  // the committed prisma/migrations ship in every /api/* function bundle
  // — src/lib/db-ensure.ts (the runtime schema guard) reads them at first
  // DB call and provisions the production Postgres when the build-time
  // `prisma migrate deploy` could not run (DATABASE_URL not reachable from
  // the build environment, verified 2026-12-21: builds went READY with the
  // step skipped and runtime died with P2021).
  //
  // v214 — the SQLite seed is NO LONGER in the /api bundles (the
  // 2026-12-22 Training Lab cold-start diet): production runs Postgres
  // since v211, so the seed was dead weight on every lambda cold start.
  // Turbopack's conservative whole-project output tracing pulls it in
  // whenever the file EXISTS at build time, so the fix lives in
  // scripts/ensure-seed.mjs: Vercel builds (VERCEL=1) skip creating the
  // seed entirely — the traced paths then resolve to nothing on the
  // builder. Local/test/Docker builds keep the seed (they read/provision
  // it at runtime); migrations still trace (the runtime schema guard
  // reads them).
  outputFileTracingIncludes: {
    "/api": ["./prisma/migrations/**/*"],
    "/api/**/*": ["./prisma/migrations/**/*"],
  },
  // 50x-upgrade: the agent resume state must never ride a server trace.
  // Same for local scratch, legacy overlays, and generated artifacts the
  // turbopack tracer would otherwise sweep into every /api bundle.
  outputFileTracingExcludes: {
    "/api/**/*": [
      "./.agent-state/**",
      "./overlay-v222/**",
      "./overlay-v223/**",
      "./overlay-v224/**",
      "./v210-out/**",
      "./upload/**",
      "./skills/**",
    ],
  },
};

export default nextConfig;
