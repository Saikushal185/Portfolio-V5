-- Apply once to a project with the owner policies from setup.sql.
-- Replace GATE_DIGEST with the digest printed by node tools/gate-digest.mjs.
begin;
create schema if not exists portfolio_private;
revoke all on schema portfolio_private from public, anon, authenticated;
grant usage on schema portfolio_private to anon;

create table portfolio_private.events (
    action text not null,
    fingerprint text not null,
    happened timestamptz not null
);
alter table portfolio_private.events enable row level security;
revoke all on portfolio_private.events from public, anon, authenticated;
create index events_age on portfolio_private.events (action, happened);
create index events_ip on portfolio_private.events (action, fingerprint, happened);

create function portfolio_private.accept_request(proof text, kind text, ip_hash text, note text)
returns boolean language plpgsql security definer set search_path = '' as $body$
declare
    stamp timestamptz;
    duration interval;
    max_count int;
begin
    if encode(sha256(convert_to(proof,'UTF8')),'hex') is distinct from 'GATE_DIGEST'
       or ip_hash is null or ip_hash !~ '^[0-9a-f]{64}$' then
        raise exception 'Unauthorized request' using errcode='42501';
    end if;
    if kind = 'note' then
        duration := interval '24 hours';
        max_count := 3;
        if note is null or char_length(note) > 2000 or note !~ '[^[:space:]]' then
            raise exception 'Invalid note';
        end if;
    elsif kind = 'login' and note is null then
        duration := interval '15 minutes';
        max_count := 5;
    else
        raise exception 'Invalid operation';
    end if;

    -- Lock across server instances so parallel submissions cannot race the counts.
    perform pg_advisory_xact_lock(779814, case when kind='note' then 1 else 2 end);
    stamp := clock_timestamp();
    delete from portfolio_private.events
      where (action='login' and happened <= stamp - interval '15 minutes')
         or (action='note' and happened <= stamp - interval '24 hours');
    if (select count(*) from portfolio_private.events
        where action=kind and fingerprint=ip_hash and happened > stamp-duration) >= max_count then
        return false;
    end if;
    if kind='note' then
        if (select count(*) from portfolio_private.events where action='note') >= 50 then
            return false;
        end if;
        insert into public.portfolio_notes(message) values(note);
    end if;
    insert into portfolio_private.events values(kind,ip_hash,stamp);
    return true;
end;
$body$;

create function public.portfolio_request(proof text, kind text, ip_hash text, note text)
returns boolean language sql security invoker set search_path = ''
as 'select portfolio_private.accept_request($1,$2,$3,$4)';
revoke all on function portfolio_private.accept_request(text,text,text,text) from public, anon, authenticated;
revoke all on function public.portfolio_request(text,text,text,text) from public, anon, authenticated;
grant execute on function portfolio_private.accept_request(text,text,text,text) to anon;
grant execute on function public.portfolio_request(text,text,text,text) to anon;
revoke insert (message) on public.portfolio_notes from anon, authenticated;
revoke insert on public.portfolio_notes from public, anon, authenticated;
commit;
select has_column_privilege('anon','public.portfolio_notes','message','insert') as direct_insert,
has_function_privilege('anon','public.portfolio_request(text,text,text,text)','execute') as gated_access;
