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

## Dedicated Supabase tests

1. Create a separate Supabase test project and apply [the migration](../supabase/migrations/001_initial_schema.sql).
2. Export `TEST_SUPABASE_URL`, `TEST_SUPABASE_SERVICE_ROLE_KEY`, `TEST_SUPABASE_PUBLISHABLE_KEY`, and `TEST_SUPABASE_DEDICATED=true` in the shell where you run Vitest. Use the test project’s API URL, secret key and publishable key. The flag confirms that this is a dedicated project.
3. Run `npm run test:db`. The suite creates fictional test records and cleans up only records created by the suite.

The dedicated suite exercises actual database constraints, permissions and concurrent operations. Use a dedicated test project so fixture data and cleanup cannot affect any deployed or shared leads.

## Postman

Import the [Leads API collection](../postman/leads-api.postman_collection.json). Set `base_url` to the origin, such as `http://localhost:3000`. Set `api_key` in a private local environment value. Run the requests in collection order, or run Create first to populate `lead_id`. The negative duplicate request uses a different formatting of the same fixture phone.

Set `fixture_phone` to a fresh fictional `+141655501xx` number before repeating the full run on the same database. Initial status is `new`; the first status update advances it to `contacted` and the combined update advances it to `qualified`. Requests include response assertions. See [Postman variables](https://learning.postman.com/latest-v-12/docs/use/send-requests/variables/variables).

## Verification status

| Check                                 | Result                                                                                                                                                                                                                                                                            |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Local unit and controlled integration | 111 tests passed in 10 files. V8 reported 88.48% line coverage and 75% branch coverage.                                                                                                                                                                                           |
| Production HTTP smoke                 | 10 loopback checks passed against the built Next.js server, covering route authentication, validation, payload limits, method handling and cache headers.                                                                                                                         |
| Native PostgreSQL 18.6                | Applied the migration in an isolated cluster. Verified constraints, table and RPC grants, rollback, idempotency, ordering and large integer offset conversion. Separate sessions confirmed real lock contention, conflict-safe inserts and preservation of both concurrent notes. |
| Dedicated hosted Supabase             | Seven cases were discovered and skipped because dedicated project credentials were unavailable. The hosted PostgREST transport still needs verification.                                                                                                                          |
| Live Vercel smoke                     | Pending production configuration and deployment.                                                                                                                                                                                                                                  |

The controlled suite verifies HTTP behavior against mocked dependencies. The native database verification exercises PostgreSQL itself. The dedicated Supabase suite covers the deployed data API, including its RPC serialization and permission behavior.
