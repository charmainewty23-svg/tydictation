-- ============================================================
-- LearnITY — My Notebook (per-student personal word bank)
--
-- Run in Supabase → SQL Editor for project mggnwzirjmibreimrwiq:
--   https://supabase.com/dashboard/project/mggnwzirjmibreimrwiq/sql/new
--
-- Safe to re-run.
-- Clear the SQL editor first. Do not re-run old incremental files.
-- Students do not run this; the teacher does.
--
-- After it succeeds, refresh LearniTY. Official school accounts can
-- then save their own English words (Chinese may start empty until
-- Cambridge fills it) and practise them in Dictation Master.
-- ============================================================

create table if not exists public.my_notebook_words (
    id         bigserial primary key,
    user_id    uuid not null references auth.users(id) on delete cascade,
    en         text not null,
    zh         text not null default '',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

alter table public.my_notebook_words
    add column if not exists user_id uuid;
alter table public.my_notebook_words
    add column if not exists en text;
alter table public.my_notebook_words
    add column if not exists zh text;
alter table public.my_notebook_words
    add column if not exists created_at timestamptz;
alter table public.my_notebook_words
    add column if not exists updated_at timestamptz;

alter table public.my_notebook_words
    alter column en set not null;
alter table public.my_notebook_words
    alter column zh set default '';
alter table public.my_notebook_words
    alter column zh set not null;
alter table public.my_notebook_words
    alter column created_at set default now();
alter table public.my_notebook_words
    alter column updated_at set default now();

-- English is required. Chinese may be empty until Cambridge fills it.
alter table public.my_notebook_words drop constraint if exists my_notebook_words_en_required;
alter table public.my_notebook_words
    add constraint my_notebook_words_en_required
    check (btrim(en) <> '');

create unique index if not exists my_notebook_words_user_en_unique
    on public.my_notebook_words (user_id, lower(btrim(en)));

create index if not exists my_notebook_words_user_created_idx
    on public.my_notebook_words (user_id, created_at);

create or replace function public.touch_my_notebook_word()
returns trigger
language plpgsql
set search_path = public
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

drop trigger if exists my_notebook_touch on public.my_notebook_words;
create trigger my_notebook_touch
    before insert or update on public.my_notebook_words
    for each row execute function public.touch_my_notebook_word();

alter table public.my_notebook_words enable row level security;

drop policy if exists "own my notebook words" on public.my_notebook_words;
create policy "own my notebook words" on public.my_notebook_words
    for all
    to authenticated
    using ((select auth.uid()) = user_id)
    with check ((select auth.uid()) = user_id);

revoke all on table public.my_notebook_words from public, anon;
grant select, insert, update, delete on table public.my_notebook_words to authenticated;
grant usage, select on sequence public.my_notebook_words_id_seq to authenticated;
revoke all on sequence public.my_notebook_words_id_seq from public, anon;

-- Check:
-- select user_id, en, zh, created_at from public.my_notebook_words order by id;
