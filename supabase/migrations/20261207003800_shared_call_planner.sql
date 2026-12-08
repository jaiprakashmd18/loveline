begin;

create table private.call_windows (
  chat uuid references public.conversations on delete cascade,
  member uuid references public.profiles on delete cascade,
  starts timestamptz not null,
  ends timestamptz not null check (ends > starts),
  zone text not null,
  primary key (chat, member)
);

create table private.call_proposals (
  chat uuid primary key references public.conversations on delete cascade,
  id uuid not null default gen_random_uuid(),
  proposer uuid not null references public.profiles on delete cascade,
  starts timestamptz not null,
  plan uuid references public.date_plans on delete cascade
);

create function public.call_planner(p_chat uuid, p_action text default 'read',
  p_start timestamptz default null, p_end timestamptz default null,
  p_zone text default null, p_id uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_active_user();
  peer uuid;
  proposal private.call_proposals;
  booking public.date_plans;
begin
  select m.user_id into peer from public.conversation_members m
    join public.conversations c on c.id=m.conversation_id
    where c.id=p_chat and c.kind='direct' and m.user_id<>me and m.left_at is null
      and private.is_conversation_member(p_chat) and private.user_is_active(m.user_id);
  if peer is null or private.is_official_inbox_reply(p_chat,me) or private.is_official_inbox_reply(p_chat,peer) then
    raise exception 'Choose an active personal chat' using errcode='42501';
  end if;
  if p_action <> 'read' then
    perform pg_advisory_xact_lock(hashtextextended(p_chat::text, 38));
  end if;
  select * into proposal from private.call_proposals p where p.chat=p_chat and p.starts>now()
    and (p.plan is null or exists(select 1 from public.date_plans d where d.id=p.plan and d.deleted_at is null));
  case p_action
  when 'read' then null;
  when 'window' then
    if p_start is null or p_end is null or p_end<=greatest(now(),p_start) or p_end>p_start+interval '24 hours'
        or p_end>now()+interval '1 year' or not exists(select 1 from pg_timezone_names where name=p_zone) then
      raise exception 'Choose a future availability window of up to 24 hours';
    end if;
    insert into private.call_windows values (p_chat,me,p_start,p_end,p_zone)
      on conflict(chat,member) do update set starts=excluded.starts, ends=excluded.ends, zone=excluded.zone;
    if proposal.plan is null and (proposal.starts<p_start or proposal.starts>=p_end) then
      delete from private.call_proposals where chat=p_chat;
    end if;
  when 'suggest' then
    if proposal.plan is not null or proposal.id is distinct from p_id or p_start is null or p_start<=now() or
      (select count(*) from private.call_windows where chat=p_chat and member in (me,peer)
         and starts<=p_start and ends>p_start)<>2 then
      raise exception 'Refresh and pick a future time when both people are free';
    end if;
    insert into private.call_proposals(chat,proposer,starts) values(p_chat,me,p_start)
      on conflict(chat) do update set proposer=me, starts=p_start, id=excluded.id, plan=null;
  when 'accept' then
    if proposal.id is null or proposal.id is distinct from p_id or proposal.proposer<>peer then
      raise exception 'Only your partner can accept a current suggestion';
    end if;
    if proposal.plan is null then
      booking := public.save_plan(null,p_chat,'Our call',proposal.starts,null,null,15);
      update private.call_proposals set plan=booking.id where chat=p_chat;
    end if;
  else raise exception 'Unknown call planner action';
  end case;
  return jsonb_build_object('windows',coalesce((select jsonb_agg(to_jsonb(w)-'chat') from private.call_windows w
    where chat=p_chat and member in (me,peer) and ends>now()),'[]'::jsonb),
    'proposal',(select to_jsonb(p)-'chat' from private.call_proposals p where chat=p_chat and starts>now()
      and (plan is null or exists(select 1 from public.date_plans d where d.id=p.plan and d.deleted_at is null))));
end;
$$;
revoke all on private.call_windows, private.call_proposals from public, anon, authenticated;
revoke all on function public.call_planner(uuid,text,timestamptz,timestamptz,text,uuid) from public, anon;
grant execute on function public.call_planner(uuid,text,timestamptz,timestamptz,text,uuid) to authenticated;
commit;
