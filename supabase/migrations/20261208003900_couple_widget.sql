begin;
create table private.couple_widget_posts (
  chat uuid references public.conversations on delete cascade,
  author uuid references public.profiles on delete cascade,
  note text,
  photo uuid references public.attachments on delete cascade,
  primary key (chat, author),
  check ((note is null) <> (photo is null)),
  check (note is null or char_length(note) between 1 and 140)
);

create table private.couple_widget_devices (
  token_hash bytea primary key,
  viewer uuid not null references public.profiles on delete cascade unique,
  chat uuid not null references public.conversations on delete cascade,
  show_preview boolean not null,
  expires_at timestamptz not null
);

create function private.couple_widget_peer(p_chat uuid, p_viewer uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select other.user_id
    from public.conversations c
    join public.conversation_members member on member.conversation_id=c.id
    join public.conversation_members other on other.conversation_id=c.id
    where c.id=p_chat and c.kind='direct' and member.user_id=p_viewer
      and other.user_id<>p_viewer and member.left_at is null and other.left_at is null
      and private.user_is_active(p_viewer) and private.user_is_active(other.user_id)
      and not private.is_official_inbox_reply(p_chat,p_viewer)
      and not private.is_official_inbox_reply(p_chat,other.user_id);
$$;

create function private.couple_widget_photo(p_chat uuid, p_photo uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(a.thumb_path,a.storage_path)
  from public.attachments a join public.messages m on m.id=a.message_id
  where a.id=p_photo and a.conversation_id=p_chat and m.conversation_id=p_chat
    and not a.view_once and m.deleted_at is null
    and a.mime_type in ('image/jpeg','image/png')
    and (a.thumb_path is not null or a.size_bytes <= 2097152);
$$;

create function public.share_couple_widget(p_chat uuid, p_note text default null, p_photo uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_active_user();
  note_text text := nullif(btrim(p_note),'');
begin
  if private.couple_widget_peer(p_chat,me) is null then
    raise exception 'An active personal chat is required' using errcode='42501';
  end if;
  if note_text is null and p_photo is null then
    delete from private.couple_widget_posts where chat=p_chat and author=me;
  else
    if p_photo is not null and private.couple_widget_photo(p_chat,p_photo) is null then
      raise exception 'Choose a JPEG or PNG photo with a thumbnail or under 2 MB';
    end if;
    insert into private.couple_widget_posts values(p_chat,me,note_text,p_photo)
      on conflict(chat,author) do update set note=excluded.note, photo=excluded.photo;
  end if;
end;
$$;

create function public.configure_couple_widget(p_chat uuid, p_token text, p_preview boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_active_user();
begin
  if p_token is null then
    delete from private.couple_widget_devices where viewer=me and chat=p_chat;
    return;
  end if;
  if private.couple_widget_peer(p_chat,me) is null or p_token !~ '^[a-f0-9]{64}$' then
    raise exception 'Could not enable widget for this chat' using errcode='42501';
  end if;
  insert into private.couple_widget_devices values(sha256(convert_to(p_token,'UTF8')),me,p_chat,coalesce(p_preview,false),now()+interval '30 days')
    on conflict(viewer) do update set token_hash=excluded.token_hash, chat=excluded.chat,
      show_preview=excluded.show_preview, expires_at=excluded.expires_at;
end;
$$;

create function public.read_couple_widget(p_token text)
returns table(chat uuid, has_post boolean, note text, photo_path text)
language sql stable security definer set search_path = '' as $$
  select d.chat, p.note is not null or media.path is not null,
    case when d.show_preview then p.note end,
    case when d.show_preview then media.path end
  from private.couple_widget_devices d
  cross join lateral (select private.couple_widget_peer(d.chat,d.viewer) as id) peer
  left join private.couple_widget_posts p on p.chat=d.chat and p.author=peer.id
  left join lateral (select private.couple_widget_photo(d.chat,p.photo) as path) media on true
  where p_token ~ '^[a-f0-9]{64}$' and d.token_hash=sha256(convert_to(p_token,'UTF8'))
    and d.expires_at>now() and peer.id is not null;
$$;

revoke all on function private.couple_widget_peer(uuid,uuid), private.couple_widget_photo(uuid,uuid) from public, anon, authenticated;
revoke all on function public.share_couple_widget(uuid,text,uuid), public.configure_couple_widget(uuid,text,boolean) from public, anon;
grant execute on function public.share_couple_widget(uuid,text,uuid), public.configure_couple_widget(uuid,text,boolean) to authenticated;
revoke all on function public.read_couple_widget(text) from public, anon, authenticated;
grant execute on function public.read_couple_widget(text) to service_role;
commit;
