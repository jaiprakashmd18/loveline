begin;
-- Count successful creations only. Reopening an existing conversation is free.
create table private.discovery_chat_starts (
  actor uuid not null references public.profiles(id) on delete cascade,
  started_at timestamptz not null default clock_timestamp()
);
create index discovery_chat_starts_actor_time on private.discovery_chat_starts(actor,started_at);
revoke all on private.discovery_chat_starts from public, anon, authenticated;

create or replace function public.start_discovery_chat(peer uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  me uuid := private.require_active_user();
  pair text := least(me::text,peer::text)||':'||greatest(me::text,peer::text);
  chat uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(me::text, 173));
  if not private.discovery_match(me,peer) then
    raise exception 'This match is no longer available';
  end if;
  select id into chat from public.conversations where direct_key=pair;
  if chat is null then
    delete from private.discovery_chat_starts where actor=me and started_at<=clock_timestamp()-interval '1 hour';
    if (select count(*) from private.discovery_chat_starts where actor=me)>=5 then
      raise exception 'You can start five new Discover chats per hour. Try again later.' using errcode='PT429';
    end if;
    insert into public.conversations(kind,direct_key,created_by) values('direct',pair,me)
      on conflict(direct_key) do nothing returning id into chat;
    if found then
      insert into private.discovery_chat_starts(actor) values(me);
    else
      select id into strict chat from public.conversations where direct_key=pair;
    end if;
  end if;
  insert into public.conversation_members(conversation_id,user_id) values(chat,me),(chat,peer) on conflict do nothing;
  return chat;
end; $$;
commit;
