# Real Estate Leads API

A REST API that gives a Greater Toronto Area real estate team one place to collect leads, track their status, and keep follow-up notes. It uses Next.js App Router, TypeScript, Supabase PostgreSQL, Zod, libphonenumber-js and Vitest on Node.js 24.

The production API requires `x-api-key`. [Live API](https://real-estate-leads-api-beige.vercel.app/api/leads) · [Public GitHub repository](https://github.com/nitin16112004/real-estate-leads-api)

## Run locally

1. Run `npm ci` with Node.js 24 installed.
2. Create a Supabase project and run [the migration](supabase/migrations/001_initial_schema.sql) in its SQL Editor.
3. Copy [.env.example](.env.example) to `.env.local`. Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (a server-side Supabase key) and `API_KEY` (generate a random key with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`).
4. Run `npm run dev`. Use `npm test` for unit and route integration tests. See the [test guide](docs/TESTING.md) for the database suite and all quality checks.

## Try the endpoints

The examples use Bash and assume `LEADS_API_KEY` is set in your shell. Copy the ID returned by the first call into `id`. GET requests have no request body. All four endpoints return protected, uncached JSON.

```sh
api=http://localhost:3000/api/leads
curl -isS "$api" -H "x-api-key: $LEADS_API_KEY" -H 'Content-Type: application/json' \
  -d '{"name":"Morgan Lee","phone":"(416) 555-0123","source":"website"}'
curl -sS "$api?status=new&source=website&page=1&limit=10" -H "x-api-key: $LEADS_API_KEY"
id=8ef93cda-6975-49aa-98b4-3e2c3d1fe842 # replace with the returned ID
curl -sS "$api/$id" -H "x-api-key: $LEADS_API_KEY"
curl -sS -X PATCH "$api/$id" -H "x-api-key: $LEADS_API_KEY" -H 'Content-Type: application/json' \
  -d '{"status":"contacted","note":"Left a voicemail."}'
```

For this example the first request returns `201` with a `Location` header. The other three return `200`. The JSON below shows the relevant parts of each response in request order. Every lead object includes all [documented fields](docs/API.md).

| Request                | Response excerpt                                                                                                                                                            |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST `/api/leads`      | `{"success":true,"data":{"id":"8ef93cda-6975-49aa-98b4-3e2c3d1fe842","phone":"+14165550123","status":"new"}}`                                                               |
| GET `/api/leads`       | `{"success":true,"data":[{"name":"Morgan Lee","status":"new"}],"pagination":{"page":1,"limit":10,"total":1,"totalPages":1,"hasNextPage":false,"hasPreviousPage":false}}`    |
| GET `/api/leads/:id`   | `{"success":true,"data":{"name":"Morgan Lee","source":"website","status":"new","notes":[]}}`                                                                                |
| PATCH `/api/leads/:id` | `{"success":true,"data":{"status":"contacted","notes":[{"id":"5be735e6-4605-43c8-ad7a-92c2c435ed82","text":"Left a voicemail.","created_at":"2026-12-01T12:05:00.000Z"}]}}` |

For Postman, import the collection and select the production environment when testing the live API. Enter the API key as the local value of the secure `api_key` variable. [Postman collection](postman/leads-api.postman_collection.json) · [Production environment](postman/vercel-production.postman_environment.json)

## Verification

119 automated tests passed across the local and hosted Supabase suites. All four endpoints passed 23 production HTTP assertions in total. GitHub Actions passed for the initial release. [Test results](docs/TESTING.md) · [CI run](https://github.com/nitin16112004/real-estate-leads-api/actions/runs/46844359659)

## Decisions

- Canadian numbers are validated against numbering metadata and stored in E.164. PostgreSQL makes the normalized phone unique and a repeat submission returns `409` even under concurrent writes. Two people sharing a number are treated as one lead for this assessment.
- The normal workflow is `new → contacted → qualified → closed_won`. A lead can move to `closed_lost` from any open status. Same-status requests are idempotent unless they also append a note. A row lock protects the transition and append, and notes can be added after closure.
- Errors use `{"success":false,"error":{"code":"…","message":"…"}}`. Invalid input returns `400`, missing or invalid keys return `401`, a missing lead returns `404`, and duplicates or invalid transitions return `409`.
- Offset pagination gives clients simple page numbers and an exact filtered count. It sorts by creation time then ID, both descending. Cursor pagination would improve deep-page reads at larger scales. Per-agent authentication, distributed rate limiting, and a dedicated notes table are natural next steps.
- OpenAI Codex assisted with implementation, tests and documentation. The first generated pagination calculation could round very large offsets. The [AI development log](docs/AI_USAGE.md) explains how the repository now calculates and preserves the exact value.

[API reference](docs/API.md) · [Architecture](docs/ARCHITECTURE.md) · [Deployment](docs/DEPLOYMENT.md) · [Video walkthrough](docs/VIDEO_WALKTHROUGH.md)
