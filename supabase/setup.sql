-- Run once in the Supabase SQL Editor after creating your confirmed admin user.
-- Replace the UUID placeholder below with their Authentication > Users ID.
-- This transaction leaves any existing public.messages table untouched.
begin;

create table public.portfolio_notes (
    id bigint generated always as identity primary key,
    created_at timestamptz not null default now(),
    message text not null check (char_length(message) between 1 and 2000 and message ~ '[^[:space:]]')
);

alter table public.portfolio_notes enable row level security;
revoke all on public.portfolio_notes from public, anon, authenticated;
grant insert (message) on public.portfolio_notes to anon, authenticated;
grant select, delete on public.portfolio_notes to authenticated;

create policy "Visitors can leave a note"
on public.portfolio_notes for insert to anon, authenticated
with check (char_length(message) between 1 and 2000 and message ~ '[^[:space:]]');

do $setup$
declare
    owner_id uuid := 'REPLACE_WITH_ADMIN_UUID';
begin
    if not exists (select 1 from auth.users where id = owner_id and email_confirmed_at is not null) then
        raise exception 'Choose a confirmed admin user in Authentication > Users';
    end if;
    execute format('create policy "Owner reads inbox" on public.portfolio_notes for select to authenticated using ((select auth.uid()) = %L::uuid)', owner_id);
    execute format('create policy "Owner deletes notes" on public.portfolio_notes for delete to authenticated using ((select auth.uid()) = %L::uuid)', owner_id);
end
$setup$;

commit;
