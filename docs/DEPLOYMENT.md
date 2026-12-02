# Deployment

Use Node.js 24 for local builds and Vercel. The API uses Next.js Route Handlers on the Node.js runtime, with customer records stored in Supabase.

## Current production deployment

The public GitHub repository and Vercel Hobby deployment are live. Vercel built the audited source from Git commit `fce0f83` using the Next.js preset and Node.js 24. The deployed application uses the configured Supabase project.

- [Public repository](https://github.com/nitin16112004/real-estate-leads-api)
- [Production Leads API](https://real-estate-leads-api-beige.vercel.app/api/leads)
- [Verified GitHub Actions run](https://github.com/nitin16112004/real-estate-leads-api/actions/runs/46844359659)
- [Vercel production deployment](https://vercel.com/nitin-661d/real-estate-leads-api/8rYiBJT4yL4G5uMG1A5pnesmWHoX)

## 1. Configure Supabase

### Check whether the migration is needed

Open the intended project in the Supabase Dashboard. Leave the Data API enabled with `public` exposed. In **SQL Editor → New query**, run this read-only query to identify existing objects. [Supabase SQL Editor](https://supabase.com/docs/guides/database/functions) · [Data API security](https://supabase.com/docs/guides/api/securing-your-api)

```sql
with expected(kind, object_name) as (
  values ('relation', 'leads'), ('type', 'lead_source'), ('type', 'lead_status'),
         ('routine', 'set_lead_updated_at'), ('routine', 'list_leads'),
         ('routine', 'update_lead')
), installed(kind, object_name) as (
  select 'relation', c.relname::text from pg_class c
  where c.relnamespace = 'public'::regnamespace
  union all
  select 'type', t.typname::text from pg_type t
  where t.typnamespace = 'public'::regnamespace
  union all
  select 'routine', p.proname::text from pg_proc p
  where p.pronamespace = 'public'::regnamespace
)
select e.kind, e.object_name, count(i.object_name) as matches
from expected e left join installed i using (kind, object_name)
group by e.kind, e.object_name
order by e.kind, e.object_name;
```

- **Every count is zero.** Open a new SQL Editor query in the same project. Paste the full contents of [001_initial_schema.sql](../supabase/migrations/001_initial_schema.sql), including `begin;` and `commit;`, and click **Run** once. After success, rerun the presence check and the catalog audit below.
- **Every count is one.** Run the catalog audit to verify the existing schema against the migration.
- **Mixed counts or any count above one.** Preserve the existing schema and records. Compare the catalog output to the migration and use a reviewed follow-up migration to resolve differences before running tests.

### Verify the installed schema and access rules

Run this catalog query in a new SQL Editor tab. The output lists schema objects and effective permissions. [PostgreSQL catalog and privilege functions](https://www.postgresql.org/docs/18/functions-info.html)

```sql
with leads as (
  select oid, relname, relkind, relrowsecurity
  from pg_class where relnamespace = 'public'::regnamespace and relname = 'leads'
), lead_functions as (
  select oid, proname, prosecdef, provolatile
  from pg_proc where pronamespace = 'public'::regnamespace and prokind = 'f'
    and proname in ('set_lead_updated_at', 'list_leads', 'update_lead')
), checked_roles(role_name) as (
  values ('public'::name), ('anon'), ('authenticated'), ('service_role')
), table_privileges(privilege) as (
  values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')
), column_privileges(privilege) as (
  values ('SELECT'), ('INSERT'), ('UPDATE'), ('REFERENCES')
)
select 'table' as section, relname::text as object_name,
       jsonb_build_object('kind', relkind, 'rls_enabled', relrowsecurity) as details
from leads
union all
select 'column', column_name::text,
       jsonb_build_object('type', udt_name, 'nullable', is_nullable, 'default', column_default,
                          'precision', numeric_precision, 'scale', numeric_scale)
from information_schema.columns where table_schema = 'public' and table_name = 'leads'
union all
select 'enum', t.typname::text, to_jsonb(array_agg(e.enumlabel order by e.enumsortorder))
from pg_type t join pg_enum e on e.enumtypid = t.oid
where t.typnamespace = 'public'::regnamespace and t.typname in ('lead_source', 'lead_status')
group by t.typname
union all
select 'constraint', c.conname::text,
       jsonb_build_object('definition', pg_get_constraintdef(c.oid), 'validated', c.convalidated)
from pg_constraint c join leads l on c.conrelid = l.oid
union all
select 'index', c.relname::text,
       jsonb_build_object('definition', pg_get_indexdef(i.indexrelid), 'valid', i.indisvalid)
from pg_index i join leads l on i.indrelid = l.oid join pg_class c on c.oid = i.indexrelid
union all
select 'trigger', t.tgname::text,
       jsonb_build_object('definition', pg_get_triggerdef(t.oid), 'enabled', t.tgenabled)
from pg_trigger t join leads l on t.tgrelid = l.oid where not t.tgisinternal
union all
select 'RLS policy', policyname::text, to_jsonb(p)
from pg_policies p where schemaname = 'public' and tablename = 'leads'
union all
select 'table grants', r.role_name::text,
       jsonb_object_agg(p.privilege, has_table_privilege(r.role_name, l.oid, p.privilege))
from leads l cross join checked_roles r cross join table_privileges p group by r.role_name
union all
select 'column grants', r.role_name::text,
       jsonb_object_agg(p.privilege, has_any_column_privilege(r.role_name, l.oid, p.privilege))
from leads l cross join checked_roles r cross join column_privileges p group by r.role_name
union all
select 'function', f.proname::text,
       jsonb_build_object('arguments', pg_get_function_identity_arguments(f.oid),
                          'returns', pg_get_function_result(f.oid),
                          'security_definer', f.prosecdef, 'volatility', f.provolatile,
                          'execute', jsonb_object_agg(r.role_name, has_function_privilege(r.role_name, f.oid, 'EXECUTE')))
from lead_functions f cross join checked_roles r
group by f.oid, f.proname, f.prosecdef, f.provolatile
order by 1, 2;
```

Compare the result to the migration and check these details.

| Area                      | Expected result                                                                                                                                                                                                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Table and enums           | `leads` is an ordinary table (`kind` is `r`) with all 11 columns. `lead_source` contains `website`, `instagram`, `facebook`, `phone`, and `referral` in that order. `lead_status` contains `new`, `contacted`, `qualified`, `closed_won`, and `closed_lost` in that order.      |
| Constraints and indexes   | The UUID primary key, unique phone constraint, and six check constraints are validated. The three pagination and filtering indexes, primary-key index, and unique phone index are valid.                                                                                        |
| Trigger and RLS           | `set_lead_updated_at` is enabled (`O`) and runs before a changed row is updated. `rls_enabled` is `true`, with zero `RLS policy` rows.                                                                                                                                          |
| Table and column grants   | `public`, `anon`, and `authenticated` have every tested privilege set to `false`. `service_role` has table `SELECT`, `INSERT`, `UPDATE`, and `DELETE`. Effective column grants reflect its table grants.                                                                        |
| RPCs and trigger function | `list_leads(bigint, integer, lead_status, lead_source)` and `update_lead(uuid, lead_status, text)` are security invoker functions. Only `service_role` can execute them among the four checked roles. Direct execution of `set_lead_updated_at()` is denied for all four roles. |

The configured hosted project matched this catalog on December 2, 2026. The seven hosted database cases and the local production HTTP smoke checks passed against it. Repeat the catalog checks if deployment uses a different project. [Verification results](TESTING.md)

### Configure the local application

Copy the project URL from **Connect**. In **Settings → API Keys**, find the server-side secret key prefixed with `sb_secret_`, or use the legacy `service_role` key if enabled. Copy `.env.example` to `.env.local` and set the following variables. Run `npm ci` and `npm run dev`, then use Postman or the examples in the README. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)

| Variable                    | Value                                                                                                                   |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `SUPABASE_URL`              | The Supabase project URL                                                                                                |
| `SUPABASE_SERVICE_ROLE_KEY` | The server-side Supabase secret or legacy service-role key                                                              |
| `API_KEY`                   | A separate token for API clients. Generate one with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. |

## 2. Push to GitHub

The public repository is `nitin16112004/real-estate-leads-api` and its production source is on `main`. Before a future push, review `git status --short`, `git diff --cached`, `git log --oneline`, and the tracked paths. Confirm the clean build, then check Git history for credentials and verify that `.env.local`, the assessment PDF, and private submission files are ignored. If a checkout needs its remote configured, use the verified repository URL below.

```sh
git remote add origin https://github.com/nitin16112004/real-estate-leads-api.git
git push -u origin HEAD:main
```

Check that the repository opens in a signed-out browser and review the **Actions** tab for CI. Leave the repository public until the review is complete.

## 3. Deploy to Vercel

The current production deployment is managed through Vercel CLI. The uploaded source came from `git archive`, which limits the upload to tracked files.

1. Select the existing `real-estate-leads-api` project in the personal Hobby workspace. Confirm the Next.js preset and Node.js 24.x.
2. Set the three application variables listed above in the **Production** environment. Keep them in Vercel environment settings and provide secret values through the dashboard or standard input. The publishable key used by the hosted database tests is local test configuration.
3. For a future release, stage an archive of the audited Git revision, link that directory to the existing Vercel project, and run `vercel deploy --prod`.
4. Open the production alias in a signed-out browser. An unauthenticated request to `/api/leads` should return the application's JSON `401`. Use the public production alias for reviewers. [Vercel CLI deployment](https://vercel.com/docs/projects/deploy-from-cli) · [Vercel environment variables](https://vercel.com/docs/environment-variables)

## 4. Verify the live API

Import the [Postman collection](../postman/leads-api.postman_collection.json) and select the [Vercel production environment](../postman/vercel-production.postman_environment.json). It sets the verified origin. Fill in `api_key` as a private local value. Run the sequence with a fresh fictional 555-01xx Canadian number and record the ID and normalized phone returned by the create request.

- Create returns `201` with a `Location` header and a normalized Canadian number.
- List, filtering and paging return `200` and matching totals.
- A separate GET returns the record created earlier.
- PATCH advances status and appends notes. Fetch the record again to confirm persistence and note order.
- Missing and invalid keys return JSON `401`, invalid phone input returns `400`, and a normalized duplicate returns `409`.
- Protected responses include `Cache-Control: no-store`.

After creating a smoke fixture, use the SQL Editor to remove that row by both the ID and phone returned by your create request, including when a subsequent check fails. Replace both placeholders before running the query.

```sql
delete from public.leads
where id = '<fixture UUID>'::uuid
  and phone = '<normalized fixture phone>'
returning id;
```

After a successful smoke test, record the verified production URL in the private submission draft and review the [walkthrough guide](VIDEO_WALKTHROUGH.md).

Keep the production domain and Supabase project available for at least one week after submission. Check the API with an authenticated list request during that window. If a database failure occurs, check the status of the Supabase project and review server logs for the error code. If key or URL values have changed, update the target environment settings and redeploy. If the signed-out domain serves a Vercel sign-in page, use the production domain and review deployment protection.
