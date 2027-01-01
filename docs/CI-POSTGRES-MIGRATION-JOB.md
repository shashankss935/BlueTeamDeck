# CI PostgreSQL Migration Job (Manual `.github/workflows/ci.yml` Addition)

The GitHub App / token used in this automated run did not advertise `workflow` scope (`X-Oauth-Scopes` empty), so `.github/workflows/ci.yml` was intentionally left untouched rather than risking a rejected push or claiming CI Postgres was verified.

Add the following job under `jobs:` in `.github/workflows/ci.yml` using an account or token with `workflows: write` permission:

```yaml
  postgres-migrations:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    services:
      postgres:
        image: postgres:16
        env:
          POSTGRES_USER: btd
          POSTGRES_PASSWORD: btd_ci_password
          POSTGRES_DB: blueteamdeck_ci
        ports:
          - 5432:5432
        options: >-
          --health-cmd="pg_isready -U btd -d blueteamdeck_ci"
          --health-interval=5s
          --health-timeout=5s
          --health-retries=10
    env:
      DATABASE_URL: postgresql://btd:btd_ci_password@localhost:5432/blueteamdeck_ci
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js 22
        uses: actions/setup-node@v4
        with:
          node-version: '22'

      - name: Setup Bun
        uses: oven-sh/setup-bun@v2
        with:
          bun-version: '1.2.14'

      - name: Install dependencies (frozen lockfile)
        run: bun install --frozen-lockfile

      - name: Validate Postgres schema & apply migrations 0..9
        run: |
          npx prisma validate --schema prisma/schema.prisma
          npx prisma migrate deploy --schema prisma/schema.prisma
          npx prisma generate --schema prisma/schema.prisma

      - name: Verify schema drift is clean
        run: |
          npx prisma migrate diff \
            --from-migrations prisma/migrations \
            --to-schema-datamodel prisma/schema.prisma \
            --shadow-database-url "$DATABASE_URL" \
            --exit-code
```

## Notes
- Migrations added by Antigravity 1:
  - `prisma/migrations/8_training_attempt_userid/migration.sql`
  - `prisma/migrations/9_ai_usage_day/migration.sql`
- Runtime verification of `postgres-migrations` remains **PENDING** until the workflow update above is committed directly by a user/token with `workflow` permission.
