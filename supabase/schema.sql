-- OUR SPACE: database schema (Stage 4)
-- Run this once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
--
-- SAFE TO RE-RUN: every statement is "create ... if not exists" or "create or replace".
-- It never drops, deletes, truncates or alters existing tables or rows.
--
-- Access model: Row Level Security is ON for every table and there are NO policies,
-- and all access is revoked from the public "anon" and "authenticated" roles.
-- Only the server (service-role key, kept in server environment variables) can read or write.

-- ───────────── helper: keep updated_at fresh ─────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ───────────── messages (her messages and your replies, one conversation) ─────────────
create table if not exists public.messages (
  id         uuid primary key default gen_random_uuid(),
  sender     text not null check (sender in ('her', 'admin')),
  body       text not null check (char_length(btrim(body)) between 1 and 2000),
  read_at    timestamptz,                       -- when the OTHER person saw it
  created_at timestamptz not null default now()
);
create index if not exists messages_created_idx on public.messages (created_at);
create index if not exists messages_unread_idx  on public.messages (sender) where read_at is null;

-- ───────────── surprises (daily surprises you schedule for her) ─────────────
create table if not exists public.surprises (
  id         uuid primary key default gen_random_uuid(),
  body       text not null check (char_length(btrim(body)) between 1 and 2000),
  status     text not null default 'draft' check (status in ('draft', 'scheduled', 'cancelled')),
  publish_at timestamptz,                       -- she sees it once this time has passed
  viewed_at  timestamptz,                       -- when she first opened it
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint surprises_scheduled_needs_time check (status <> 'scheduled' or publish_at is not null)
);
create index if not exists surprises_due_idx on public.surprises (status, publish_at);
create or replace trigger surprises_updated_at before update on public.surprises
  for each row execute function public.set_updated_at();

-- ───────────── letters (new love letters; the ones already in the code stay in the code) ─────────────
create table if not exists public.letters (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (char_length(btrim(title)) between 1 and 200),
  body       text not null check (char_length(btrim(body)) between 1 and 20000),
  status     text not null default 'draft' check (status in ('draft', 'scheduled', 'published')),
  publish_at timestamptz,                       -- visible to her once this time has passed
  opened_at  timestamptz,                       -- when she first opened it
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint letters_live_needs_time check (status = 'draft' or publish_at is not null)
);
create index if not exists letters_due_idx on public.letters (status, publish_at);
create or replace trigger letters_updated_at before update on public.letters
  for each row execute function public.set_updated_at();

-- ───────────── questions and her answers ─────────────
create table if not exists public.questions (
  id           uuid primary key default gen_random_uuid(),
  body         text not null check (char_length(btrim(body)) between 1 and 1000),
  status       text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint questions_published_needs_time check (status = 'draft' or published_at is not null)
);
create or replace trigger questions_updated_at before update on public.questions
  for each row execute function public.set_updated_at();

create table if not exists public.answers (
  id          uuid primary key default gen_random_uuid(),
  question_id uuid not null unique references public.questions (id) on delete cascade,
  body        text not null check (char_length(btrim(body)) between 1 and 5000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create or replace trigger answers_updated_at before update on public.answers
  for each row execute function public.set_updated_at();

-- ───────────── bucket list ─────────────
create table if not exists public.bucket_items (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(btrim(title)) between 1 and 200),
  note         text check (note is null or char_length(note) <= 1000),
  completed    boolean not null default false,
  completed_at timestamptz,
  completed_by text check (completed_by is null or completed_by in ('her', 'admin')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create or replace trigger bucket_items_updated_at before update on public.bucket_items
  for each row execute function public.set_updated_at();

-- ───────────── notifications (what she did, shown to you) ─────────────
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  type       text not null check (type in ('message', 'answer', 'surprise_viewed', 'letter_opened', 'bucket_completed')),
  title      text not null,
  ref_table  text,
  ref_id     uuid,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_feed_idx on public.notifications (created_at desc);
create index if not exists notifications_unread_idx on public.notifications (created_at desc) where read_at is null;

-- ───────────── lock everything down ─────────────
alter table public.messages      enable row level security;
alter table public.surprises     enable row level security;
alter table public.letters       enable row level security;
alter table public.questions     enable row level security;
alter table public.answers       enable row level security;
alter table public.bucket_items  enable row level security;
alter table public.notifications enable row level security;

revoke all on table public.messages, public.surprises, public.letters, public.questions,
                    public.answers, public.bucket_items, public.notifications
  from anon, authenticated;

-- ═════════════════════════════════════════════════════════════════════════════
-- CHAT CLEARING + VOICE NOTES  (added to fix: "permission denied for table chat_visibility")
-- Also safe to re-run. Nothing here deletes or truncates any message.
-- ═════════════════════════════════════════════════════════════════════════════

-- Voice-note columns used by the chat API (no-ops if they already exist).
alter table public.messages add column if not exists kind              text not null default 'text';
alter table public.messages add column if not exists audio_url         text;
alter table public.messages add column if not exists audio_public_id   text;
alter table public.messages add column if not exists audio_duration_ms integer;
alter table public.messages add column if not exists audio_peaks       jsonb;

-- One row per viewer: "hide everything up to cleared_at". Messages are never deleted.
create table if not exists public.chat_visibility (
  viewer     text primary key check (viewer in ('her')),
  cleared_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.chat_visibility enable row level security;   -- RLS stays ON, still no policies

-- clear_chat_for(): remembers "now" as her cleared-at moment. It only writes chat_visibility.
create or replace function public.clear_chat_for(p_viewer text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  stamp timestamptz := now();
begin
  if p_viewer is distinct from 'her' then
    raise exception 'unknown viewer';
  end if;
  update public.chat_visibility set cleared_at = stamp, updated_at = stamp where viewer = p_viewer;
  if not found then
    insert into public.chat_visibility (viewer, cleared_at, updated_at) values (p_viewer, stamp, stamp);
  end if;
  return stamp;
end;
$$;

-- ───────────── permissions (THE FIX) ─────────────
-- Row Level Security does not replace GRANTs. The server uses the service_role key, which bypasses
-- RLS but still needs table privileges. chat_visibility had none, hence "permission denied".
-- anon / authenticated (the public browser roles) stay completely locked out.
revoke all on table public.chat_visibility from anon, authenticated;
revoke all on function public.clear_chat_for(text) from public, anon, authenticated;

grant usage on schema public to service_role;
grant select, insert, update, delete on table
  public.messages, public.surprises, public.letters, public.questions, public.answers,
  public.bucket_items, public.notifications, public.chat_visibility
  to service_role;
grant execute on function public.clear_chat_for(text) to service_role;

-- ═════════════════════════════════════════════════════════════════════════════
-- MESSAGE REPLIES  (swipe / tap "Reply" on a message)
-- Safe to re-run. Only adds one nullable column and an index; no message is changed or deleted.
-- ═════════════════════════════════════════════════════════════════════════════
alter table public.messages
  add column if not exists reply_to_id uuid references public.messages (id) on delete set null;
create index if not exists messages_reply_to_idx on public.messages (reply_to_id) where reply_to_id is not null;

-- Make the API pick up the new column straight away.
notify pgrst, 'reload schema';
-- ==========================================
-- STAGE 7: LOVE LETTER REACTIONS + REPLIES
-- ==========================================

create table if not exists public.letter_reactions (
  letter_id uuid primary key
    references public.letters(id) on delete cascade,
  is_hearted boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.messages
  add column if not exists reply_to_letter_id uuid
  references public.letters(id) on delete set null;

create index if not exists messages_reply_to_letter_idx
  on public.messages (reply_to_letter_id)
  where reply_to_letter_id is not null;

alter table public.letter_reactions enable row level security;

revoke all on table public.letter_reactions
  from anon, authenticated;

grant select, insert, update, delete
  on table public.letter_reactions
  to service_role;

notify pgrst, 'reload schema';