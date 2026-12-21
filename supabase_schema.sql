-- TASABBUR initial database schema for Supabase/PostgreSQL
-- Apply only after creating a Supabase project and reviewing this schema.
create extension if not exists pgcrypto;
create type public.content_status as enum ('draft','in_review','approved','published','rejected','archived');
create type public.content_kind as enum ('article','hadith','dhikr','dua','book','lesson','resource');
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'reader' check (role in ('reader','editor','reviewer','admin')),
  created_at timestamptz not null default now()
);
create table public.content_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text unique,
  kind public.content_kind not null,
  section text not null,
  body jsonb not null default '{}'::jsonb,
  source_title text,
  source_url text,
  rights_note text,
  review_notes text,
  status public.content_status not null default 'draft',
  created_by uuid references auth.users(id),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.quran_ayahs (
  id bigint generated always as identity primary key,
  surah_number smallint not null check (surah_number between 1 and 114),
  ayah_number smallint not null check (ayah_number > 0),
  text_uthmani text not null,
  juz_number smallint,
  page_number smallint,
  source_version text not null,
  verified boolean not null default false,
  unique (surah_number, ayah_number)
);
create table public.user_bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_type text not null check (item_type in ('quran','content')),
  item_key text not null,
  created_at timestamptz not null default now(),
  unique(user_id,item_type,item_key)
);
create table public.reading_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  surah_number smallint check (surah_number between 1 and 114),
  ayah_number smallint,
  page_number smallint,
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
alter table public.content_items enable row level security;
alter table public.quran_ayahs enable row level security;
alter table public.user_bookmarks enable row level security;
alter table public.reading_progress enable row level security;
-- Public can read only published content and verified Quran text.
create policy "published content is public" on public.content_items for select using (status='published');
create policy "verified Quran is public" on public.quran_ayahs for select using (verified=true);
create policy "users manage own bookmarks" on public.user_bookmarks for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
create policy "users manage own progress" on public.reading_progress for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
-- Admin/editor/reviewer write policies must be added only after a trusted role-assignment
-- process is implemented. Never let clients self-assign elevated roles.
