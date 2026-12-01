begin;

create type public.lead_source as enum ('website', 'instagram', 'facebook', 'phone', 'referral');
create type public.lead_status as enum ('new', 'contacted', 'qualified', 'closed_won', 'closed_lost');

create table public.leads (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  phone text not null constraint leads_phone_unique unique
    check (phone ~ '^\+1[2-9][0-9]{2}[2-9][0-9]{6}$'),
  email text check (char_length(email) between 1 and 254),
  source public.lead_source not null,
  budget numeric(14, 2) check (budget >= 0 and budget < 1000000000000),
  looking_for text check (char_length(looking_for) <= 1000),
  status public.lead_status not null default 'new',
  notes jsonb not null default '[]'::jsonb check (jsonb_typeof(notes) = 'array'),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create index leads_created_id_idx on public.leads (created_at desc, id desc);
create index leads_status_created_id_idx on public.leads (status, created_at desc, id desc);
create index leads_source_created_id_idx on public.leads (source, created_at desc, id desc);

alter table public.leads enable row level security;
revoke all on table public.leads from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.leads to service_role;

create function public.set_lead_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := greatest(clock_timestamp(), old.updated_at + interval '1 microsecond');
  return new;
end;
$$;

create trigger set_lead_updated_at
before update on public.leads
for each row
when (old.* is distinct from new.*)
execute function public.set_lead_updated_at();

-- Return the page and its exact matching count in the same database snapshot.
create function public.list_leads(
  p_offset bigint,
  p_limit integer,
  p_status public.lead_status,
  p_source public.lead_source
)
returns table (leads public.leads[], total bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with matching as not materialized (
    select l as lead, l.created_at, l.id from public.leads as l
    where (p_status is null or l.status = p_status)
      and (p_source is null or l.source = p_source)
  ), page as (
    select lead, created_at, id from matching
    order by created_at desc, id desc
    limit p_limit offset p_offset
  )
  select coalesce(array_agg(lead order by created_at desc, id desc), array[]::public.leads[]),
    (select count(*) from matching)
  from page;
$$;

create function public.update_lead(
  p_id uuid,
  p_status public.lead_status,
  p_note text
)
returns setof public.leads
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_lead public.leads;
begin
  select l.* into current_lead
  from public.leads as l
  where l.id = p_id
  for update;

  if not found then
    return;
  end if;

  if p_status is not null and p_status <> current_lead.status and not (
    case current_lead.status
      when 'new' then p_status in ('contacted', 'closed_lost')
      when 'contacted' then p_status in ('qualified', 'closed_lost')
      when 'qualified' then p_status in ('closed_won', 'closed_lost')
      else false
    end
  ) then
    raise sqlstate 'PT409' using message = 'Invalid lead status transition';
  end if;

  if p_note is null and (p_status is null or p_status = current_lead.status) then
    return next current_lead;
    return;
  end if;

  if p_note is not null and char_length(btrim(p_note)) not between 1 and 2000 then
    raise sqlstate '22023' using message = 'Invalid note length';
  end if;

  return query
  update public.leads as l
  set status = coalesce(p_status, l.status),
      notes = case
        when p_note is null then l.notes
        else l.notes || jsonb_build_array(jsonb_build_object(
          'id', gen_random_uuid(), 'text', p_note, 'created_at', clock_timestamp()
        ))
      end
  where l.id = p_id
  returning l.*;
end;
$$;

revoke execute on function public.set_lead_updated_at() from public, anon, authenticated, service_role;
revoke execute on function public.list_leads(bigint, integer, public.lead_status, public.lead_source)
  from public, anon, authenticated, service_role;
revoke execute on function public.update_lead(uuid, public.lead_status, text)
  from public, anon, authenticated, service_role;
grant execute on function public.list_leads(bigint, integer, public.lead_status, public.lead_source)
  to service_role;
grant execute on function public.update_lead(uuid, public.lead_status, text)
  to service_role;

commit;
