begin;

create table private.partner_beta_links (
  id uuid primary key default gen_random_uuid(),
  inviter uuid not null unique references public.profiles on delete cascade,
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  accepted_by uuid references public.profiles on delete set null,
  chat uuid references public.conversations on delete set null
);

create table private.partner_beta_pairs (
  chat uuid primary key references public.conversations on delete cascade,
  inviter uuid not null references public.profiles on delete cascade,
  partner uuid not null references public.profiles on delete cascade,
  accepted_at timestamptz not null default now()
);

create function public.create_partner_beta_link()
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_active_user();
  token uuid;
begin
  if not exists(select 1 from auth.users where id=me and email_confirmed_at is not null)
    then raise exception 'Verify your email before inviting your partner'; end if;
  insert into private.partner_beta_links(inviter) values(me)
    on conflict(inviter) do update set id=gen_random_uuid(), expires_at=now()+interval '7 days',
      accepted_at=null, accepted_by=null, chat=null
  returning id into token;
  return token;
end;
$$;

create function public.accept_partner_beta_link(p_token uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_active_user();
  invitation private.partner_beta_links;
  pair text;
  conversation uuid;
begin
  select * into invitation from private.partner_beta_links where id=p_token for update;
  if invitation.id is null or invitation.inviter=me or invitation.accepted_at is not null
     or invitation.expires_at<=now() or not private.user_is_active(invitation.inviter)
     or not exists(select 1 from auth.users where id=me and email_confirmed_at is not null)
     or exists(select 1 from auth.users where id in (me, invitation.inviter)
        and lower(email)='jaiprakashmdofficial@gmail.com') then
    raise exception 'This partner link is unavailable' using errcode='42501';
  end if;
  pair := least(me::text,invitation.inviter::text)||':'||greatest(me::text,invitation.inviter::text);
  insert into public.conversations(kind,direct_key,created_by) values('direct',pair,invitation.inviter)
    on conflict(direct_key) do nothing returning id into conversation;
  if conversation is null then
    select id into conversation from public.conversations where direct_key=pair;
    if private.couple_widget_peer(conversation,me) is distinct from invitation.inviter then
      raise exception 'This conversation is unavailable' using errcode='42501';
    end if;
  else
    insert into public.conversation_members(conversation_id,user_id)
      values(conversation,me),(conversation,invitation.inviter);
  end if;
  perform private.link_contacts(me,invitation.inviter);
  update public.direct_message_requests set status='accepted', conversation_id=conversation
    where pair_key=pair and status='pending';
  insert into private.partner_beta_pairs(chat,inviter,partner) values(conversation,invitation.inviter,me)
    on conflict(chat) do nothing;
  update private.partner_beta_links set accepted_at=now(),accepted_by=me,chat=conversation where id=p_token;
  return conversation;
end;
$$;

create function public.latest_our_space_post(p_chat uuid)
returns table(note text, photo_path text)
language sql stable security definer set search_path = '' as $$
  select p.note, private.couple_widget_photo(p_chat,p.photo)
  from private.couple_widget_posts p
  where p.chat=p_chat and p.author=private.couple_widget_peer(p_chat,auth.uid());
$$;

revoke all on function public.create_partner_beta_link(),public.accept_partner_beta_link(uuid),
  public.latest_our_space_post(uuid) from public,anon;
grant execute on function public.create_partner_beta_link(),public.accept_partner_beta_link(uuid),
  public.latest_our_space_post(uuid) to authenticated;

commit;
