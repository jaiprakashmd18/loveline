begin;

-- New opt-in space, deliberately isolated from existing chats, journal and Plus.
create table private.space_v2_consents (
  chat uuid not null references public.conversations(id) on delete cascade,
  author uuid not null references public.profiles(id) on delete cascade,
  primary key (chat, author)
);
create table private.space_v2_entries (
  id uuid primary key default gen_random_uuid(),
  chat uuid not null references public.conversations(id) on delete cascade,
  author uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('memory','milestone','countdown','diary','note')),
  title text not null check (char_length(btrim(title)) between 1 and 100),
  body text not null default '' check (char_length(body) <= 2000),
  on_date date not null check (on_date between date '1900-01-01' and date '2200-12-31'),
  shared boolean not null default false,
  created_at timestamptz not null default now(),
  check (kind = 'diary' or shared)
);
create index space_v2_entries_chat_author on private.space_v2_entries(chat,author,created_at desc);
create table private.space_v2_checkins (
  chat uuid not null references public.conversations(id) on delete cascade,
  author uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  mood text not null check (mood in ('Happy','Loved','Calm','Tired','Missing you','Stressed','Down','Thoughtful')),
  answer text not null check (char_length(btrim(answer)) between 1 and 500),
  primary key (chat,author,day)
);
alter table private.space_v2_consents enable row level security;
alter table private.space_v2_entries enable row level security;
alter table private.space_v2_checkins enable row level security;
revoke all on private.space_v2_consents, private.space_v2_entries, private.space_v2_checkins
  from public, anon, authenticated;

-- Blocking ends the new space's mutual consent. Both must opt in after unblock.
create function private.space_v2_pause_on_block()
returns trigger language plpgsql security definer set search_path='' as $$
declare chat_id uuid;
begin
  for chat_id in
    select c.id from public.conversations c
    where c.kind='direct' and c.direct_key=least(new.actor::text,new.peer::text)||':'||greatest(new.actor::text,new.peer::text)
  loop
    perform pg_advisory_xact_lock(hashtextextended('space-v2:'||chat_id::text,0));
    delete from private.space_v2_consents where chat=chat_id;
  end loop;
  return new;
end;
$$;
revoke all on function private.space_v2_pause_on_block() from public,anon,authenticated;
create trigger space_v2_pause_on_block after insert on public.discovery_blocks
  for each row execute function private.space_v2_pause_on_block();

-- Only the narrow RPC can access the unexposed tables. All writes bind author to auth.uid().
create function private.space_v2_action(
  p_chat uuid, p_action text, p_kind text, p_title text, p_body text,
  p_on_date date, p_shared boolean, p_id uuid, p_mood text, p_day date
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me uuid := private.require_active_user();
  partner_id uuid;
  today date := (now() at time zone 'UTC')::date;
  enabled boolean;
  peer_enabled boolean;
  paired boolean;
  my_check jsonb;
  peer_check jsonb;
begin
  if p_action <> 'read' then
    perform pg_advisory_xact_lock(hashtextextended('space-v2:'||p_chat::text,0));
  end if;
  partner_id := private.couple_widget_peer(p_chat, me);
  -- Allow an author to remove their own data even after their partner leaves/blocks.
  if p_action = 'delete_entry' then
    delete from private.space_v2_entries where chat=p_chat and author=me and id=p_id;
  elsif p_action = 'clear_checkin' then
    delete from private.space_v2_checkins where chat=p_chat and author=me and day=coalesce(p_day,today);
  elsif p_action = 'disable' then
    -- Either partner may close sharing; both must opt in again.
    if exists(select 1 from private.space_v2_consents where chat=p_chat and author=me) then
      delete from private.space_v2_consents where chat=p_chat;
    end if;
  end if;
  if partner_id is null or exists (
    select 1 from public.discovery_blocks b where (b.actor,b.peer) in ((me,partner_id),(partner_id,me))
  ) then
    -- Successful owner-only removals never disclose peers or conversation membership.
    if p_action in ('delete_entry','clear_checkin','disable') then return jsonb_build_object('available',false); end if;
    return jsonb_build_object('available',false);
  end if;
  if p_action not in ('read','enable','disable','save_entry','delete_entry','checkin','clear_checkin') or p_action is null then
    raise exception 'Unknown space action';
  end if;
  if p_action='enable' then
    insert into private.space_v2_consents(chat,author) values(p_chat,me) on conflict do nothing;
  end if;
  select exists(select 1 from private.space_v2_consents c where c.chat=p_chat and c.author=me),
    exists(select 1 from private.space_v2_consents c where c.chat=p_chat and c.author=partner_id)
    into enabled,peer_enabled;
  paired := enabled and peer_enabled;
  if p_action in ('save_entry','checkin') and not paired then
    raise exception 'Both partners must enable this space first' using errcode='42501';
  end if;
  if p_action='save_entry' then
    if p_kind is null or p_kind not in ('memory','milestone','countdown','diary','note')
       or p_on_date is null or p_on_date not between date '1900-01-01' and date '2200-12-31'
       or coalesce(char_length(btrim(p_title)),0) not between 1 and 100
       or coalesce(char_length(p_body),0) > 2000 then
      raise exception 'Choose a title, type and valid date';
    end if;
    if p_id is null then
      if (select count(*) from private.space_v2_entries where chat=p_chat and author=me) >= 100 then
        raise exception 'You have 100 entries. Remove one before adding another.';
      end if;
      insert into private.space_v2_entries(chat,author,kind,title,body,on_date,shared)
      values(p_chat,me,p_kind,btrim(p_title),coalesce(btrim(p_body),''),p_on_date,p_kind<>'diary' or coalesce(p_shared,false));
    else
      update private.space_v2_entries set kind=p_kind,title=btrim(p_title),body=coalesce(btrim(p_body),''),
        on_date=p_on_date,shared=p_kind<>'diary' or coalesce(p_shared,false)
      where chat=p_chat and author=me and id=p_id;
      if not found then raise exception 'Entry not found' using errcode='42501'; end if;
    end if;
  elsif p_action='checkin' then
    if p_day is distinct from today then raise exception 'A new daily question is available. Refresh first.'; end if;
    if p_mood is null or p_mood not in ('Happy','Loved','Calm','Tired','Missing you','Stressed','Down','Thoughtful')
       or coalesce(char_length(btrim(p_body)),0) not between 1 and 500 then
      raise exception 'Choose a mood and enter an answer (up to 500 characters)';
    end if;
    -- Only retain each author's current check-in, rather than an invisible history.
    delete from private.space_v2_checkins where chat=p_chat and author=me and day<>today;
    insert into private.space_v2_checkins(chat,author,day,mood,answer)
      values(p_chat,me,today,p_mood,btrim(p_body))
      on conflict(chat,author,day) do update set mood=excluded.mood,answer=excluded.answer;
  end if;
  if paired then
    select jsonb_build_object('mood',c.mood,'answer',c.answer)
      into my_check from private.space_v2_checkins c where c.chat=p_chat and c.author=me and c.day=today;
    -- Peer answers and moods are revealed only after both submit.
    if my_check is not null then
      select jsonb_build_object('mood',c.mood,'answer',c.answer)
        into peer_check from private.space_v2_checkins c where c.chat=p_chat and c.author=partner_id and c.day=today;
    end if;
  end if;
  return jsonb_build_object('available',true,'enabled',enabled,'peer_enabled',peer_enabled,'paired',paired,
    'day',today,'mine',my_check,'theirs',peer_check,
    'entries',coalesce((
      select jsonb_agg(jsonb_build_object('id',e.id,'mine',e.author=me,'kind',e.kind,'title',e.title,
        'body',e.body,'on_date',e.on_date,'shared',e.shared) order by e.on_date desc,e.created_at desc,e.id)
      from private.space_v2_entries e where e.chat=p_chat
      and (e.author=me or (paired and e.author=partner_id and e.shared))
    ),'[]'::jsonb));
end;
$$;
revoke all on function private.space_v2_action(uuid,text,text,text,text,date,boolean,uuid,text,date) from public,anon,authenticated;
grant execute on function private.space_v2_action(uuid,text,text,text,text,date,boolean,uuid,text,date) to authenticated;
-- Public wrapper is invoker-rights; the private function checks current access on every call.
create function public.our_space_v2(
  p_chat uuid, p_action text default 'read', p_kind text default null,
  p_title text default null, p_body text default null, p_on_date date default null,
  p_shared boolean default false, p_id uuid default null, p_mood text default null, p_day date default null
) returns jsonb language sql security invoker set search_path='' as $$
  select private.space_v2_action(p_chat,p_action,p_kind,p_title,p_body,p_on_date,p_shared,p_id,p_mood,p_day);
$$;
revoke all on function public.our_space_v2(uuid,text,text,text,text,date,boolean,uuid,text,date) from public,anon;
grant execute on function public.our_space_v2(uuid,text,text,text,text,date,boolean,uuid,text,date) to authenticated;
commit;
