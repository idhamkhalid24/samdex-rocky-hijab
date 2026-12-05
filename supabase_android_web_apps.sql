-- SQL Supabase untuk project: ofdlqyrbrhxkocqpbali
-- Jalankan di Supabase Dashboard > SQL Editor.
--
-- Penyimpanan source aplikasi sekarang dibedakan berdasarkan:
-- 1. app_name
-- 2. package_name
--
-- Jadi beberapa APK bisa memakai Supabase dan tabel yang sama selama
-- nama aplikasi atau package name berbeda.

create table if not exists public.android_web_apps (
  id text primary key,
  app_name text,
  package_name text,
  source_type text not null check (source_type in ('link', 'html', 'zip')),
  source_value text not null,
  updated_at timestamptz not null default now()
);

alter table public.android_web_apps
add column if not exists app_name text;

alter table public.android_web_apps
add column if not exists package_name text;

alter table public.android_web_apps
add column if not exists source_type text;

alter table public.android_web_apps
add column if not exists source_value text;

alter table public.android_web_apps
add column if not exists updated_at timestamptz not null default now();

-- Migrasi baris lama yang dulu hanya memakai id='default'.
-- Untuk proyek Android ini, baris lama diarahkan ke app/package bawaan.
update public.android_web_apps
set
  app_name = coalesce(nullif(app_name, ''), 'HTML Switcher'),
  package_name = coalesce(nullif(package_name, ''), 'com.alfajri.htmlswitcher'),
  id = coalesce(nullif(id, ''), 'com.alfajri.htmlswitcher::HTML Switcher')
where app_name is null
   or app_name = ''
   or package_name is null
   or package_name = ''
   or id is null
   or id = '';

alter table public.android_web_apps
alter column app_name set not null;

alter table public.android_web_apps
alter column package_name set not null;

alter table public.android_web_apps
alter column source_type set not null;

alter table public.android_web_apps
alter column source_value set not null;

create unique index if not exists android_web_apps_app_package_key
on public.android_web_apps (app_name, package_name);

create or replace function public.set_android_web_apps_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_android_web_apps_updated_at on public.android_web_apps;

create trigger set_android_web_apps_updated_at
before update on public.android_web_apps
for each row
execute function public.set_android_web_apps_updated_at();

alter table public.android_web_apps enable row level security;

drop policy if exists "anon can read app source" on public.android_web_apps;
drop policy if exists "anon can insert app source" on public.android_web_apps;
drop policy if exists "anon can update app source" on public.android_web_apps;

create policy "anon can read app source"
on public.android_web_apps
for select
to anon
using (true);

create policy "anon can insert app source"
on public.android_web_apps
for insert
to anon
with check (true);

create policy "anon can update app source"
on public.android_web_apps
for update
to anon
using (true)
with check (true);

grant usage on schema public to anon;
grant select, insert, update on table public.android_web_apps to anon;

-- Cek data tersimpan:
-- select app_name, package_name, source_type, updated_at
-- from public.android_web_apps
-- order by updated_at desc;
