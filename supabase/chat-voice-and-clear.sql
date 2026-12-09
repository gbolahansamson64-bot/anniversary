-- OUR SPACE: voice notes + independent chat clearing
-- Run this once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Run it BEFORE you deploy the new code.
--
-- SAFE TO RE-RUN. It only ADDS columns, a table and a function.
-- It never drops, deletes, truncates or rewrites any existing message.
-- Every existing message keeps working: it simply becomes kind = 'text'.

-- ───────────── voice notes: extra columns on messages ─────────────
alter table public.messages add column if not exists kind              text not null default 'text';
alter table public.messages add column if not exists audio_url         text;
alter table public.messages add column if not exists audio_public_id   text;
alter table public.messages add column if not exists audio_duration_ms integer;
alter table public.messages add column if not exists audio_peaks       jsonb;   -- the waveform bars, 0-100

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'messages_kind_valid') then
    alter table public.messages
      add constraint messages_kind_valid check (kind in ('text', 'voice'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'messages_voice_has_audio') then
    alter table public.messages
      add constraint messages_voice_has_audio check (
        kind = 'text'
        or (audio_url is not null and audio_duration_ms is not null and audio_duration_ms between 1 and 600000)
      );
  end if;
end $$;

-- ───────────── chat visibility: "hide everything up to this moment" per person ─────────────
-- Nothing is deleted. A row here only says: for this viewer, messages older than cleared_at are hidden.
-- Today only the 'her' row is used (she clears her own chat, or you clear it for her).
create table if not exists public.chat_visibility (
  viewer     text primary key check (viewer in ('her', 'admin')),
  cleared_at timestamptz not null,
  updated_at timestamptz not null default now()
);

alter table public.chat_visibility enable row level security;
revoke all on table public.chat_visibility from anon, authenticated;

-- Uses the DATABASE clock, the same clock that stamps messages.created_at,
-- so a message sent right after a clear is never hidden by accident.
create or replace function public.clear_chat_for(p_viewer text)
returns timestamptz
language plpgsql
set search_path = ''
as $$
declare
  stamp timestamptz;
begin
  if p_viewer not in ('her', 'admin') then
    raise exception 'invalid viewer';
  end if;
  insert into public.chat_visibility as v (viewer, cleared_at)
  values (p_viewer, clock_timestamp())
  on conflict (viewer) do update set cleared_at = excluded.cleared_at, updated_at = now()
  returning v.cleared_at into stamp;
  return stamp;
end;
$$;

revoke all on function public.clear_chat_for(text) from public, anon, authenticated;
grant execute on function public.clear_chat_for(text) to service_role;
