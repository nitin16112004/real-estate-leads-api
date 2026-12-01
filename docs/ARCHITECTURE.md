# Architecture

```mermaid
flowchart TD
    Client["Website backend, agent tool or Postman"] --> Route["Next.js route handler"]
    Route --> Auth["API key check"]
    Auth --> Validation["Zod validation and phone normalization"]
    Validation --> Service["Lead service"]
    Service --> Repository["Supabase repository"]
    Repository --> Postgres["PostgreSQL leads table and SQL functions"]
    Postgres --> Repository
    Repository --> Service
    Service --> Response["JSON and HTTP status"]
```

Route handlers under `src/app/api/leads` authenticate the request before reading customer data. They parse JSON within a 16 KiB limit, enforce schemas for bodies, filters and IDs, and use shared response helpers. `src/services` builds the business operation, while `src/repositories` talks to Supabase and maps database failures. `src/config` validates environment settings at runtime. Protected responses carry a no-store policy.

The [migration](../supabase/migrations/001_initial_schema.sql) creates the `leads` table, typed source and status enums, a UUID primary key, the phone uniqueness constraint, field checks, indexes and SQL functions. The `list_leads` function returns the requested page and exact matching count from one database snapshot. It orders leads by creation time and uses the UUID to break timestamp ties.

An insert relies on the database’s unique phone constraint to arbitrate concurrent attempts. A duplicate maps to HTTP `409` while the first record and its follow-up history remain intact. The update function locks a lead row, checks the requested transition against its current status, appends the note if present, and returns the resulting record. Those steps share one transaction, so concurrent note additions preserve both entries and a rejected transition leaves the notes intact. Status transition rules live in the SQL update path.

The server uses a Supabase credential with `service_role` access. The migration enables row-level security, restricts public roles’ grants, and limits function execution to the trusted server role. The caller’s assessment key is independent of the Supabase credential. The API hashes the candidate key and the expected key to fixed-length digests before timing-safe comparison. Configuration errors surface without exposing values.

JSONB keeps note history together for a small assessment dataset. A dedicated notes table would make pagination and reporting easier and support an audit trail per agent. Offset pagination allows arbitrary page numbers at the cost of deeper scans and possible movement between pages under concurrent inserts. With larger data volumes, a cursor on `(created_at, id)` would make sequential traversal more efficient. A future multi-agent version could use identity, roles and distributed rate limiting.
