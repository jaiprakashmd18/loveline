begin;
create table private.device_link_requests (
  id uuid primary key default gen_random_uuid(),
  secret_hash text not null,
  ip_hash text not null,
  code text not null,
  device text not null,
  created_at timestamptz not null default now(),
  approved_by uuid references auth.users on delete cascade,
  consumed boolean not null default false
);
create index device_link_requests_ip_time on private.device_link_requests(ip_hash,created_at);
create table private.linked_devices (
  session_id uuid primary key references auth.sessions(id) on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  device text not null,
  linked_at timestamptz not null default now()
);
create index linked_devices_user on private.linked_devices(user_id);

create function public.device_link_start(p_secret text,p_ip text,p_code text,p_device text)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_ip, 41));
  if (select count(*) from private.device_link_requests where ip_hash=p_ip and created_at>now()-interval '5 minutes') >= 8 then
    raise exception 'Try again in a few minutes' using errcode='PT429';
  end if;
  delete from private.device_link_requests where created_at<now()-interval '15 minutes';
  insert into private.device_link_requests(secret_hash,ip_hash,code,device)
    values(p_secret,p_ip,p_code,p_device) returning id into result;
  return result;
end;
$$;

create function public.device_link_approve(p_id uuid,p_code text,p_user uuid)
returns boolean language sql security definer set search_path='' as $$
  with approved as (
    update private.device_link_requests set approved_by=p_user
    where id=p_id and code=p_code and approved_by is null and not consumed
      and created_at>now()-interval '5 minutes' and private.user_is_active(p_user)
    returning 1
  ) select exists(select 1 from approved);
$$;

create function public.device_link_claim(p_id uuid,p_secret text)
returns table(state text,user_id uuid,device text)
language plpgsql security definer set search_path='' as $$
declare pairing private.device_link_requests;
begin
  select * into pairing from private.device_link_requests r where r.id=p_id
    and r.secret_hash=p_secret and r.created_at>now()-interval '5 minutes' and not r.consumed for update;
  if not found then return; end if;
  if pairing.approved_by is null then
    return query select 'pending'::text,null::uuid,null::text;
  elsif private.user_is_active(pairing.approved_by) then
    update private.device_link_requests r set consumed=true where r.id=p_id;
    return query select 'approved'::text,pairing.approved_by,pairing.device;
  end if;
end;
$$;

create function public.device_link_record(p_session uuid,p_user uuid,p_device text)
returns boolean language sql security definer set search_path='' as $$
  with added as (
    insert into private.linked_devices(session_id,user_id,device)
      select s.id,p_user,p_device from auth.sessions s where s.id=p_session and s.user_id=p_user
      returning 1
  ) select exists(select 1 from added);
$$;

create function public.my_linked_devices()
returns table(session_id uuid,device text,linked_at timestamptz,current_device boolean)
language sql stable security definer set search_path='' as $$
  select d.session_id,d.device,d.linked_at,d.session_id::text=(auth.jwt()->>'session_id')
  from private.linked_devices d where d.user_id=auth.uid() and private.is_active_user()
  order by d.linked_at desc;
$$;

create function public.revoke_linked_device(p_session uuid)
returns boolean language sql security definer set search_path='' as $$
  with removed as (
    delete from auth.sessions s using private.linked_devices d
    where s.id=p_session and d.session_id=s.id and d.user_id=auth.uid()
      and s.id::text is distinct from (auth.jwt()->>'session_id') and private.is_active_user()
    returning 1
  ) select exists(select 1 from removed);
$$;

revoke all on function public.device_link_start(text,text,text,text), public.device_link_approve(uuid,text,uuid),
  public.device_link_claim(uuid,text), public.device_link_record(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.device_link_start(text,text,text,text), public.device_link_approve(uuid,text,uuid),
  public.device_link_claim(uuid,text), public.device_link_record(uuid,uuid,text) to service_role;
revoke all on function public.my_linked_devices(),public.revoke_linked_device(uuid) from public,anon;
grant execute on function public.my_linked_devices(),public.revoke_linked_device(uuid) to authenticated;
commit;
