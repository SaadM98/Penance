-- Penance: initial schema. Idempotent where practical.
create extension if not exists pgcrypto;

create table if not exists public.courts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  code text not null unique check (char_length(code) = 6),
  mode text not null default 'friends' check (mode in ('friends','couple')),
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  court_id uuid not null references public.courts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 40),
  emoji text not null default '🙂',
  created_at timestamptz not null default now(),
  unique (court_id, user_id)
);
create index if not exists members_user_idx on public.members(user_id);

create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  court_id uuid not null references public.courts(id) on delete cascade,
  debtor_id uuid not null references public.members(id) on delete cascade,
  creditor_id uuid not null references public.members(id) on delete cascade,
  title text not null,
  amount numeric not null check (amount > 0),
  unit text not null check (unit in ('$','favour')),
  remaining numeric not null check (remaining >= 0),
  status text not null default 'open' check (status in ('open','paid')),
  created_at timestamptz not null default now()
);
create index if not exists debts_court_idx on public.debts(court_id);

create table if not exists public.forfeits (
  id uuid primary key default gen_random_uuid(),
  debt_id uuid not null references public.debts(id) on delete cascade,
  description text not null,
  value numeric not null check (value >= 0),
  source text not null default 'human' check (source in ('human','judge')),
  status text not null default 'offered'
    check (status in ('offered','accepted','submitted','approved','rejected')),
  proof_url text,
  judge_comment text,
  created_at timestamptz not null default now()
);
create index if not exists forfeits_debt_idx on public.forfeits(debt_id);

create table if not exists public.pleas (
  id uuid primary key default gen_random_uuid(),
  debt_id uuid not null references public.debts(id) on delete cascade,
  messages jsonb not null default '[]'::jsonb,
  outcome jsonb,
  created_at timestamptz not null default now()
);
create index if not exists pleas_debt_idx on public.pleas(debt_id);

create table if not exists public.rulings (
  id uuid primary key default gen_random_uuid(),
  court_id uuid not null references public.courts(id) on delete cascade,
  side_a jsonb not null,
  side_b jsonb not null,
  ruling jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists rulings_court_idx on public.rulings(court_id);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  court_id uuid not null references public.courts(id) on delete cascade,
  type text not null,
  text text not null,
  created_at timestamptz not null default now()
);
create index if not exists events_court_idx on public.events(court_id, created_at desc);

-- Membership helpers (SECURITY DEFINER avoids RLS recursion on members).
create or replace function public.is_court_member(p_court uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members m where m.court_id = p_court and m.user_id = auth.uid());
$$;

create or replace function public.is_debt_member(p_debt uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.debts d
    join public.members m on m.court_id = d.court_id
    where d.id = p_debt and m.user_id = auth.uid());
$$;

-- RLS
alter table public.courts enable row level security;
alter table public.members enable row level security;
alter table public.debts enable row level security;
alter table public.forfeits enable row level security;
alter table public.pleas enable row level security;
alter table public.rulings enable row level security;
alter table public.events enable row level security;

drop policy if exists courts_member on public.courts;
create policy courts_member on public.courts for select
  using (public.is_court_member(id));

drop policy if exists members_member on public.members;
create policy members_member on public.members for all
  using (public.is_court_member(court_id))
  with check (public.is_court_member(court_id));

drop policy if exists debts_member on public.debts;
create policy debts_member on public.debts for all
  using (public.is_court_member(court_id))
  with check (public.is_court_member(court_id));

drop policy if exists forfeits_member on public.forfeits;
create policy forfeits_member on public.forfeits for all
  using (public.is_debt_member(debt_id))
  with check (public.is_debt_member(debt_id));

drop policy if exists pleas_member on public.pleas;
create policy pleas_member on public.pleas for all
  using (public.is_debt_member(debt_id))
  with check (public.is_debt_member(debt_id));

drop policy if exists rulings_member on public.rulings;
create policy rulings_member on public.rulings for all
  using (public.is_court_member(court_id))
  with check (public.is_court_member(court_id));

drop policy if exists events_member on public.events;
create policy events_member on public.events for all
  using (public.is_court_member(court_id))
  with check (public.is_court_member(court_id));

-- RPCs
create or replace function public.gen_court_code()
returns text language plpgsql volatile as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result text;
  i int;
begin
  loop
    result := '';
    for i in 1..6 loop
      result := result || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.courts where code = result);
  end loop;
  return result;
end $$;

create or replace function public.create_court(p_name text, p_mode text, p_nickname text, p_emoji text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_court uuid;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  insert into public.courts (name, code, mode)
    values (p_name, public.gen_court_code(), p_mode)
    returning id into v_court;
  insert into public.members (court_id, user_id, nickname, emoji)
    values (v_court, auth.uid(), p_nickname, coalesce(nullif(p_emoji, ''), '🙂'));
  insert into public.events (court_id, type, text)
    values (v_court, 'court_created', p_nickname || ' opened the court "' || p_name || '"');
  return v_court;
end $$;

create or replace function public.join_court(p_code text, p_nickname text, p_emoji text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_court uuid;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  select id into v_court from public.courts where code = upper(trim(p_code));
  if v_court is null then raise exception 'No court found for that code'; end if;
  insert into public.members (court_id, user_id, nickname, emoji)
    values (v_court, auth.uid(), p_nickname, coalesce(nullif(p_emoji, ''), '🙂'))
    on conflict (court_id, user_id) do update set nickname = excluded.nickname, emoji = excluded.emoji;
  insert into public.events (court_id, type, text)
    values (v_court, 'member_joined', p_nickname || ' entered the court');
  return v_court;
end $$;

revoke all on function public.create_court(text,text,text,text) from public, anon;
revoke all on function public.join_court(text,text,text) from public, anon;
grant execute on function public.create_court(text,text,text,text) to authenticated;
grant execute on function public.join_court(text,text,text) to authenticated;

-- Realtime
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'events'
  ) then
    alter publication supabase_realtime add table public.events;
  end if;
end $$;

-- Storage: private 'proof' bucket; objects live under "<court_id>/..."
insert into storage.buckets (id, name, public)
values ('proof', 'proof', false)
on conflict (id) do nothing;

drop policy if exists proof_member_read on storage.objects;
create policy proof_member_read on storage.objects for select to authenticated
  using (bucket_id = 'proof' and exists (
    select 1 from public.members m
    where m.user_id = auth.uid() and m.court_id::text = (storage.foldername(name))[1]));

drop policy if exists proof_member_insert on storage.objects;
create policy proof_member_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'proof' and exists (
    select 1 from public.members m
    where m.user_id = auth.uid() and m.court_id::text = (storage.foldername(name))[1]));
