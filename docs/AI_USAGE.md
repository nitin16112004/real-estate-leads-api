# AI development log

OpenAI Codex assisted with reading the brief, implementing the TypeScript routes and PostgreSQL migration, drafting Vitest cases, and preparing developer documentation and Postman requests.

The implementation uses two decisions reviewed against the requirements. Phone numbers are parsed with Canadian numbering metadata before reaching a unique database constraint. Status validation and note appending use one row-locked database operation so a conflicting transition cannot save a note.

The first AI-generated repository code multiplied `(page - 1) * limit` using JavaScript numbers. Both inputs can be valid while their product exceeds the safe integer range and rounds to a different offset. The implementation calculates the offset with `BigInt` and sends an exact decimal string for offsets above that range. PostgreSQL receives the value as a `bigint`.

The [repository regression test](../tests/integration/database-errors.test.ts) passes page 9007199254740990 and limit 99 through the GET handler and asserts that the Supabase RPC receives the exact decimal offset. All five cases in the targeted test file passed.
