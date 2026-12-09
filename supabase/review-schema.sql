-- Review Desk: logins with roles (analyst / qa / supervisor). Run once in Supabase > SQL Editor.

create table if not exists rd_profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null,
  role text not null default 'analyst' check (role in ('analyst','qa','supervisor'))
);

create table if not exists rd_docs (
  path text primary key,
  coll text not null,
  id text not null,
  aid text,                      -- analyst the row belongs to (roster, evals, acks)
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists rd_docs_coll on rd_docs (coll);

create or replace function rd_role() returns text
language sql stable security definer set search_path = public as
$$ select role from rd_profiles where id = auth.uid() $$;

alter table rd_profiles enable row level security;
alter table rd_docs enable row level security;

-- Profiles: everyone signed in can read names; you can create and rename yourself, but never change your role.
drop policy if exists rd_profiles_read on rd_profiles;
create policy rd_profiles_read on rd_profiles for select to authenticated using (true);
drop policy if exists rd_profiles_insert on rd_profiles;
create policy rd_profiles_insert on rd_profiles for insert to authenticated with check (id = auth.uid() and role = 'analyst');
drop policy if exists rd_profiles_update on rd_profiles;
create policy rd_profiles_update on rd_profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and role = rd_role());

-- Documents: QA and supervisors read everything, analysts read only their own rows.
drop policy if exists rd_docs_read on rd_docs;
create policy rd_docs_read on rd_docs for select to authenticated
  using (rd_role() in ('qa','supervisor') or aid = auth.uid()::text);

-- Only QA writes evaluations. Analysts write their own roster entry and acknowledgements.
create or replace function rd_can_write(c text, a text) returns boolean
language sql stable security definer set search_path = public as
$$ select case
     when rd_role() = 'qa' then true
     when rd_role() = 'analyst' and a = auth.uid()::text and (c = 'roster' or c like 'acks/%') then true
     else false end $$;

drop policy if exists rd_docs_insert on rd_docs;
create policy rd_docs_insert on rd_docs for insert to authenticated with check (rd_can_write(coll, aid));
drop policy if exists rd_docs_update on rd_docs;
create policy rd_docs_update on rd_docs for update to authenticated using (rd_can_write(coll, aid)) with check (rd_can_write(coll, aid));
drop policy if exists rd_docs_delete on rd_docs;
create policy rd_docs_delete on rd_docs for delete to authenticated using (rd_can_write(coll, aid));

-- PDF storage (private bucket, files live under <analyst id>/...)
insert into storage.buckets (id, name, public) values ('rd-pdfs', 'rd-pdfs', false) on conflict (id) do nothing;
drop policy if exists rd_pdfs_read on storage.objects;
create policy rd_pdfs_read on storage.objects for select to authenticated
  using (bucket_id = 'rd-pdfs' and (rd_role() in ('qa','supervisor') or (storage.foldername(name))[1] = auth.uid()::text));
drop policy if exists rd_pdfs_insert on storage.objects;
create policy rd_pdfs_insert on storage.objects for insert to authenticated with check (bucket_id = 'rd-pdfs' and rd_role() = 'qa');
drop policy if exists rd_pdfs_delete on storage.objects;
create policy rd_pdfs_delete on storage.objects for delete to authenticated using (bucket_id = 'rd-pdfs' and rd_role() = 'qa');

alter publication supabase_realtime add table rd_docs;
