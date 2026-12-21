import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // v211: pin the turbopack workspace root to the app directory. With
  // both bun.lock and package-lock.json present turbopack walks up
  // looking for a workspace parent — in the build sandbox that made
  // .next/standalone nest under <parent>/<dirname>/ and broke the
  // postbuild step; on any host it also emits the "two lockfiles"
  // warning. cwd is the app root for `next build` everywhere.
  turbopack: { root: process.cwd() },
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
  // Serverless portability (2026-12-14, generalized v71): ship the SQLite
  // seed database inside every /api/* function bundle. src/lib/db.ts copies
  // it to the OS temp dir (the only writable directory on most serverless
  // hosts) at first import and points DATABASE_URL there. Without this
  // include the seed never reaches the function and Prisma dies with
  // "Unable to open the database file". Applies to any host that uses the
  // standalone/function output (Vercel was the original 2026-12-14 case);
  // plain self-hosted runs are unaffected.
  //
  // v211.2.1: the committed prisma/migrations ALSO ship in every /api/*
  // bundle — src/lib/db-ensure.ts (the runtime schema guard) reads them
  // at first DB call and provisions the production Postgres when the
  // build-time `prisma migrate deploy` could not run (DATABASE_URL not
  // reachable from the build environment, verified 2026-12-21: builds
  // went READY with the step skipped and runtime died with P2021).
  outputFileTracingIncludes: {
    "/api": ["./db/custom.db", "./prisma/migrations/**/*"],
    "/api/**/*": ["./db/custom.db", "./prisma/migrations/**/*"],
  },
};

export default nextConfig;
