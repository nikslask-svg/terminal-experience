-- Returns Desk: shared database with login (run once in Supabase > SQL Editor)

create table if not exists returns_docs (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null
);

alter table returns_docs enable row level security;
alter table profiles enable row level security;

-- Every signed-in user (you create them by hand, signups are off) can read and write rows.
drop policy if exists "team read write" on returns_docs;
create policy "team read write" on returns_docs for all to authenticated using (true) with check (true);

drop policy if exists "profiles read" on profiles;
create policy "profiles read" on profiles for select to authenticated using (true);
drop policy if exists "profiles own insert" on profiles;
create policy "profiles own insert" on profiles for insert to authenticated with check (id = auth.uid());
drop policy if exists "profiles own update" on profiles;
create policy "profiles own update" on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Live updates between users
alter publication supabase_realtime add table returns_docs;
