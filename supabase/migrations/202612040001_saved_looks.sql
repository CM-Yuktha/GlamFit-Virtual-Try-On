-- Run once in the Supabase SQL editor, or use `supabase db push`.
create table public.looks (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  kind text not null check (kind in ('makeup', 'clothes')),
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  source_path text not null,
  result_path text not null,
  created_at timestamptz not null default now(),
  constraint owned_source_path check (source_path = user_id::text || '/' || id::text || '/original.jpg'),
  constraint owned_result_path check (result_path = user_id::text || '/' || id::text || '/result.jpg')
);

create index looks_user_created_idx on public.looks(user_id, created_at desc);
alter table public.looks enable row level security;
revoke all on public.looks from anon;
grant select, insert, delete on public.looks to authenticated;

create policy "Read own looks" on public.looks for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Save own looks" on public.looks for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Delete own looks" on public.looks for delete to authenticated
  using ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('looks', 'looks', false, 5242880, array['image/jpeg']);

create policy "Read own look images" on storage.objects for select to authenticated
  using (bucket_id = 'looks' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Upload own look images" on storage.objects for insert to authenticated
  with check (bucket_id = 'looks' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Delete own look images" on storage.objects for delete to authenticated
  using (bucket_id = 'looks' and (storage.foldername(name))[1] = (select auth.uid())::text);
