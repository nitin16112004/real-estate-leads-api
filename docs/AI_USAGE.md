# AI development log

OpenAI Codex assisted with reading the brief, implementing the TypeScript routes and PostgreSQL migration, drafting Vitest cases, and preparing developer documentation and Postman requests.

The implementation uses two decisions reviewed against the requirements. Phone numbers are parsed with Canadian numbering metadata before reaching a unique database constraint. Status validation and note appending use one row-locked database operation so a conflicting transition cannot save a note.

The first AI-generated repository code multiplied `(page - 1) * limit` using JavaScript numbers. Both inputs can be valid while their product exceeds the safe integer range and rounds to a different offset. The implementation calculates the offset with `BigInt` and sends an exact decimal string for offsets above that range. PostgreSQL receives the value as a `bigint`.

The [repository regression test](../tests/integration/database-errors.test.ts) passes page 9007199254740990 and limit 99 through the GET handler and asserts that the Supabase RPC receives the exact decimal offset. All five cases in the targeted test file passed.

During hosted verification, the earlier environment validator accepted the template Supabase URL because it matched the expected HTTPS URL shape. The validator now rejects the template hostname before creating the database client. A regression test verifies that validation identifies `SUPABASE_URL` without exposing its value. [Environment regression tests](../tests/unit/env.test.ts)

The first hosted run also caught a flaw in the AI-generated pagination fixture. It supplied `status` for only one row in a bulk insert. PostgREST treated the missing bulk values as null and PostgreSQL rejected the fixture. The test now supplies each row's status explicitly. The separate single-row case continues to verify the database default. [Hosted database tests](../tests/database/leads.test.ts)
