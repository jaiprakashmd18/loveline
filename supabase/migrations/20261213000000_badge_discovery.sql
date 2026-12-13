begin;
create table public.discovery_preferences (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 status text not null check(status in ('Single','Dating someone','Taken','Engaged','Married','Situationship','Open relationship','Recently separated','It’s complicated','Prefer not to say')),
 interests text[] not null check(interests <@ array['Ready to mingle','Friendship','Casual dating','Something serious','Emotional support','Physical connection','Just exploring','Taking a break']::text[]),
 mode text not null check(mode in ('matches','partner','closed')),
 partner uuid references public.profiles(id) on delete set null check(partner <> user_id)
);
create table public.discovery_blocks(actor uuid references public.profiles on delete cascade, peer uuid references public.profiles on delete cascade, primary key(actor,peer));
create table public.discovery_reports(id bigint generated always as identity primary key, actor uuid references public.profiles on delete set null, peer uuid references public.profiles on delete set null, reason text not null check(length(trim(reason)) between 1 and 500), created_at timestamptz default now());
alter table public.discovery_preferences enable row level security;
alter table public.discovery_blocks enable row level security;
alter table public.discovery_reports enable row level security;
revoke all on public.discovery_preferences, public.discovery_blocks, public.discovery_reports from public,anon,authenticated;
grant select,insert,update on public.discovery_preferences to authenticated;
grant insert,select,delete on public.discovery_blocks to authenticated;
grant insert on public.discovery_reports to authenticated;
create policy own_prefs on public.discovery_preferences for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid() and (not ('Physical connection'=any(interests)) or coalesce((auth.jwt()->'app_metadata'->>'adult_verified')='true',false)));
create policy own_blocks on public.discovery_blocks for all to authenticated using(actor=auth.uid()) with check(actor=auth.uid() and peer<>actor);
create policy submit_report on public.discovery_reports for insert to authenticated with check(actor=auth.uid() and peer<>actor);
create function private.discovery_match(a uuid,b uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.discovery_preferences x join public.discovery_preferences y on y.user_id=b
 join public.profiles p on p.id=y.user_id join public.authorized_emails e on e.id=p.authorized_email_id and e.status='active'
 where x.user_id=a and a<>b and x.mode='matches' and y.mode='matches'
 and not ('Taking a break'=any(x.interests) or 'Taking a break'=any(y.interests))
 and exists(select 1 from unnest(x.interests) i where i=any(y.interests) and (i<>'Ready to mingle' or (x.status='Single' and y.status='Single')))
 and not exists(select 1 from public.discovery_blocks where (actor,peer) in ((a,b),(b,a))));
$$;
create function public.discover_members() returns table(id uuid,name text,status text) language sql stable security definer set search_path='' as $$
 select p.id,coalesce(nullif(p.display_name,''),'Loveline member'),d.status from public.profiles p join public.discovery_preferences d on d.user_id=p.id
 where private.discovery_match(private.require_active_user(),p.id) order by p.id limit 100;
$$;
create function public.start_discovery_chat(peer uuid) returns uuid language plpgsql security definer set search_path='' as $$
 declare me uuid:=private.require_active_user(); chat uuid;
 begin
 if not private.discovery_match(me,peer) then raise exception 'This match is no longer available'; end if;
 insert into public.conversations(kind,direct_key,created_by) values('direct',least(me::text,peer::text)||':'||greatest(me::text,peer::text),me)
 on conflict(direct_key) do update set direct_key=excluded.direct_key returning id into chat;
 insert into public.conversation_members(conversation_id,user_id) values(chat,me),(chat,peer) on conflict do nothing;
 return chat; end; $$;
create function private.enforce_discovery_messages() returns trigger language plpgsql security definer set search_path='' as $$
 declare other uuid; mine public.discovery_preferences; theirs public.discovery_preferences;
 begin
 if new.sender_id is null then return new; end if;
 select * into mine from public.discovery_preferences where user_id=new.sender_id;
 if exists(select 1 from public.conversations where id=new.conversation_id and kind='direct') then
 select user_id into other from public.conversation_members where conversation_id=new.conversation_id and user_id<>new.sender_id limit 1;
 select * into theirs from public.discovery_preferences where user_id=other;
 if exists(select 1 from public.discovery_blocks where (actor,peer) in ((new.sender_id,other),(other,new.sender_id))) then raise exception 'Messaging unavailable'; end if;
 end if;
 if mine.mode='partner' or theirs.mode='partner' then
 if other is null or mine.mode is distinct from 'partner' or theirs.mode is distinct from 'partner' or mine.partner is distinct from other or theirs.partner is distinct from new.sender_id then raise exception 'Partner-only messaging is enabled'; end if;
 end if;
 return new; end; $$;
create trigger enforce_discovery_messages before insert on public.messages for each row execute function private.enforce_discovery_messages();
create function private.discovery_new_direct() returns trigger language plpgsql security definer set search_path='' as $$
 declare ids uuid[]; begin
 if new.kind='direct' and not exists(select 1 from public.conversations where direct_key=new.direct_key) then
 ids:=string_to_array(new.direct_key,':')::uuid[];
 if exists(select 1 from public.discovery_preferences where user_id=any(ids) and (mode in ('closed','partner') or (mode='matches' and not private.discovery_match(ids[1],ids[2])))) or exists(select 1 from public.discovery_blocks where actor=any(ids) and peer=any(ids)) then raise exception 'New chats are disabled'; end if;
 end if; return new; end; $$;
create trigger discovery_new_direct before insert on public.conversations for each row execute function private.discovery_new_direct();
revoke all on function private.discovery_match(uuid,uuid), public.discover_members(),public.start_discovery_chat(uuid) from public,anon;
grant execute on function public.discover_members(),public.start_discovery_chat(uuid) to authenticated;
commit;