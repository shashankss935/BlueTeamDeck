import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import { dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const eslintConfig = [...nextCoreWebVitals, ...nextTypescript, {
  rules: {
    // R17 (shipped v84): the lint relaxations from v1 are gone for every
    // rule that now passes clean — 15 rules re-enabled after measuring
    // real violations (scripts/r17-lint-probe.mjs) and fixing them
    // (scripts/r17-fix-escapes.mjs): prefer-const, no-useless-escape,
    // and 13 zero-violation rules (no-debugger, no-empty, no-unreachable,
    // no-fallthrough, no-redeclare, no-case-declarations,
    // no-irregular-whitespace, no-mixed-spaces-and-tabs,
    // ban-ts-comment, prefer-as-const, display-name, no-img-element,
    // no-html-link-for-pages). The heavy style rules below stay OFF —
    // each would demand hundreds of judgment-call edits (no-unused-vars
    // 272, no-non-null-assertion 155, no-console 56, no-explicit-any 19)
    // with real regression risk in a 200k-line codebase.

    // TypeScript rules — still off (judgment-call heavy)
    "@typescript-eslint/no-explicit-any": "off",
    "@typescript-eslint/no-unused-vars": "off",
    "@typescript-eslint/no-non-null-assertion": "off",

    // React rules — still off (hooks semantics / purity need case review)
    "react-hooks/exhaustive-deps": "off",
    "react-hooks/purity": "off",
    "react/no-unescaped-entities": "off",
    "react/prop-types": "off",
    "react-compiler/react-compiler": "off",

    // General JavaScript rules — still off (style / logging policy)
    "no-unused-vars": "off",
    "no-console": "off",
    "no-undef": "off",
  },
}, {
  ignores: ["node_modules/**", ".next/**", "out/**", "build/**", "next-env.d.ts", "examples/**", "skills", "scripts/**", "download/**", "upload/**", "public/*.html", ".zcode-site/**", ".zscripts/**", "tool-results/**", "db-backups/**", ".merge-backup/**", "prisma/generated/**", "backups/**", "overlay-v209/**", "overlay-v220/**", "overlay-v222/**", "v210-out/**"]
}];

export default eslintConfig;
