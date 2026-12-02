# Testing

Run these commands with Node.js 24.

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run test:coverage
npm run build
```

GitHub Actions runs the lint, type, test and build checks for pushes and pull requests. Unit tests cover API key comparison, schemas, and Canadian phone normalization. Route integration tests exercise the actual handlers with controlled repository dependencies, including authentication before database access, validation failures, response codes, errors, filters, pagination and updates.

## Hosted Supabase tests

Apply [the migration](../supabase/migrations/001_initial_schema.sql) before running the seven hosted cases. Choose one mode.

### Use the configured application project

In `.env.local`, set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to the application project values. Add that project's publishable key as `SUPABASE_PUBLISHABLE_KEY` for the direct public access test. Keep the key in local configuration. The app uses only the three variables listed in [.env.example](../.env.example).

In PowerShell, opt in for the current run:

```powershell
$env:TEST_SUPABASE_ISOLATED = 'true'
try {
  npm.cmd run test:db
} finally {
  Remove-Item Env:TEST_SUPABASE_ISOLATED
}
```

Each suite run gives its fictional leads a random marker. Cleanup selects fixture IDs by that marker and deletes only those IDs with the same marker. Run this mode during a quiet window so unrelated writes do not change filtered counts between requests.

### Use a separate test project

Create a separate Supabase project and apply the migration there. Set `TEST_SUPABASE_URL`, `TEST_SUPABASE_SERVICE_ROLE_KEY`, `TEST_SUPABASE_PUBLISHABLE_KEY`, and `TEST_SUPABASE_DEDICATED=true` in the test process, then run `npm run test:db`. This mode verifies that the application and test project URLs differ.

Without an opt-in, all hosted cases skip. With an opt-in but without a publishable key, the direct public access case skips. The other cases cover table constraints, exact pagination, duplicate creation, concurrency and rollback.

## Postman

Import the [Leads API collection](../postman/leads-api.postman_collection.json). Use the local collection origin for local testing or select the [production environment](../postman/vercel-production.postman_environment.json) for the live Vercel API. Set `api_key` in a private local environment value. Run the requests in collection order, or run Create first to populate `lead_id`. The negative duplicate request uses a different formatting of the same fixture phone.

Set `fixture_phone` to a fresh fictional `+141655501xx` number before repeating the full run on the same database. The first status update advances the lead from `new` to `contacted`. The combined update advances it to `qualified`. Requests include response assertions. See [Postman variables](https://learning.postman.com/latest-v-12/docs/use/send-requests/variables/variables).

## Verification status

| Check                                  | Result                                                                                                                                                                                                                                                                                                                                             |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Local unit and controlled integration  | 112 passed in 10 files. Coverage was 88.48% lines, 88.70% statements, 75.26% branches, and 92% functions.                                                                                                                                                                                                                                          |
| Hosted connection and API schema       | Supabase authenticated the server credential. The leads table, all 11 columns, both enums, and both RPCs matched the API schema and responded successfully. A request without a key received HTTP 401.                                                                                                                                             |
| Hosted integration                     | 7 passed in the configured application project. The suite verified defaults, constraints, duplicate and note concurrency, rollback, exact pagination, and PostgreSQL permission errors for public table and RPC calls. It removed only the uniquely marked fixtures. A read-only check counted zero remaining hosted-suite or HTTP smoke fixtures. |
| Production build and hosted HTTP smoke | Build passed. The local production server passed 22 HTTP assertions with hosted Supabase, including all four routes, missing and invalid keys, no-store headers, Canadian normalization, concurrent duplicates, atomic PATCH, simultaneous notes, and filtered pagination. The isolated smoke fixture was removed and cleanup was confirmed.       |
| Lint and TypeScript                    | ESLint and strict TypeScript passed.                                                                                                                                                                                                                                                                                                               |
| Credential exposure                    | The history scan found no configured credentials or common secret patterns. The production client and server artifacts contained no exact matches for the configured credentials.                                                                                                                                                                  |
| Native PostgreSQL 18.6                 | Earlier isolated verification covered migration application, grants, rollback, idempotency, pagination, and separate-session lock contention.                                                                                                                                                                                                      |
| Hosted catalog audit                   | The SQL Editor output matched the migration for 11 columns, both enums, eight validated constraints, five valid indexes, the enabled update trigger, RLS with zero lead policies, and effective table, column, and function grants.                                                                                                                |
| Live Vercel smoke                      | 23 HTTP assertions passed on the public Vercel alias. All four routes, unauthenticated access to the app, invalid keys, Canadian normalization, concurrent duplicates, atomic updates, simultaneous notes, filtering, pagination, no-store and Supabase persistence were verified. The fictional lead was removed and cleanup was confirmed.       |

The coverage figures include local unit and controlled integration tests. The hosted suite separately exercises the real Data API and PostgreSQL. See the [deployment guide](DEPLOYMENT.md) for the read-only catalog query.
