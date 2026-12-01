# Deployment

Use Node.js 24 for local builds and Vercel. The API uses Next.js Route Handlers on the Node.js runtime, with customer records stored in Supabase.

## 1. Configure Supabase

1. Create a free Supabase project and wait for it to become ready. Leave the Data API enabled with `public` exposed.
2. Open **SQL Editor → New query**, paste [001_initial_schema.sql](../supabase/migrations/001_initial_schema.sql) and run it once in the new project. Save the migration in Git and apply any later changes as additional migrations.
3. Run the following checks in the SQL Editor.

```sql
select relrowsecurity
from pg_class
where oid = 'public.leads'::regclass;

select conname, pg_get_constraintdef(oid)
from pg_constraint
where conrelid = 'public.leads'::regclass
order by conname;

select indexname, indexdef
from pg_indexes
where schemaname = 'public' and tablename = 'leads'
order by indexname;

select p.proname, p.prosecdef,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_execute,
       has_function_privilege('service_role', p.oid, 'EXECUTE') as server_execute
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('list_leads', 'update_lead')
order by p.proname;

select has_table_privilege('anon', 'public.leads', 'SELECT') as anon_read,
       has_table_privilege('authenticated', 'public.leads', 'SELECT') as authenticated_read,
       has_table_privilege('service_role', 'public.leads', 'SELECT') as server_read;
```

Expect RLS enabled, a unique phone constraint, indexes matching the migration, invoker functions, public reads and execution denied, and server reads and execution allowed.

4. Copy the project URL from the **Connect** dialog. In **Settings → API Keys**, obtain a secret key prefixed with `sb_secret_` for server use. A legacy `service_role` key also works when enabled. See [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys).
5. Copy `.env.example` to `.env.local`, then populate the variables below. Run `npm ci` and `npm run dev`. Check the local API with Postman or the commands in the README.

| Variable                    | Value                                                                                                                   |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `SUPABASE_URL`              | The Supabase project URL                                                                                                |
| `SUPABASE_SERVICE_ROLE_KEY` | The server-side Supabase secret or legacy service-role key                                                              |
| `API_KEY`                   | A separate token for API clients. Generate one with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. |

## 2. Push to GitHub

After publication is authorized, create a public repository named `real-estate-leads-api`. Review `git status --short`, `git diff --cached`, `git log --oneline` and the tracked paths. Review history for credentials, local config, and private assessment materials before pushing. Copy your repository’s Git URL and run the following commands, replacing the placeholder.

```sh
git remote add origin https://github.com/YOUR_ACCOUNT/real-estate-leads-api.git
git push -u origin HEAD:main
```

Check that the repository opens in a signed-out browser and review the **Actions** tab for CI. Leave the repository public until the review is complete.

## 3. Deploy to Vercel

1. In Vercel, select **Add New → Project** and import the GitHub repository. Use the **Next.js** preset and the repository root.
2. Add the three environment variables above to **Production**. For a Preview deployment, use separate credentials if it needs a separate data store. Set Node.js to **24.x** under project build settings if needed.
3. Deploy and copy the public production domain from the project. Use the production domain for the review link. A generated deployment URL can be protected even when the production domain is public.
4. Open the public production URL without a Vercel session. An unauthenticated request to `/api/leads` should return an API JSON `401`. This confirms the request reached the application and the assessment key controls access. See [Vercel for GitHub](https://vercel.com/docs/git/vercel-for-github), [environment variables](https://vercel.com/docs/environment-variables), and [deployment protection](https://vercel.com/docs/deployment-protection).

## 4. Verify the live API

Use the [Postman collection](../postman/leads-api.postman_collection.json), setting `base_url` to the production origin with no trailing slash. Run the sequence against a fresh fictional number using an unassigned 555-01xx fixture in the collection, and verify:

- Create returns `201` with a `Location` header and a normalized Canadian number.
- List, filtering and paging return `200` and matching totals.
- A separate GET returns the record created earlier.
- PATCH advances status and appends notes. Fetch the record again to confirm persistence and note order.
- Missing and invalid keys return JSON `401`, invalid phone input returns `400`, and a normalized duplicate returns `409`.

Keep the production domain and Supabase project available for at least one week after submission. Check the API with an authenticated list request during that window. If a database failure occurs, check the status of the Supabase project and review server logs for the error code. If key or URL values have changed, update the target environment settings and redeploy. If the signed-out domain serves a Vercel sign-in page, use the production domain and review deployment protection.
