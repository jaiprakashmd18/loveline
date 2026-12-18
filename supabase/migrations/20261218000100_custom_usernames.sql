begin;
-- Existing account IDs and messages stay unchanged. NULL means not yet claimed.
alter table public.profiles add column username text;
alter table public.profiles add column username_changed_at timestamptz;
alter table public.profiles add constraint profile_username_format check (
  username is null or (
    username ~ '^[a-z0-9_]{3,24}$' and left(username,3) <> 'll_'
    and username not in ('admin','administrator','founder','loveline','support','moderator','official','system','security')
  )
);
create unique index profiles_username_unique on public.profiles (lower(username)) where username is not null;

-- Keep the cooldown server-controlled; ordinary users can only edit their own username.
grant update (username) on public.profiles to authenticated;
create function private.guard_username_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.username is distinct from old.username then
    if new.username is null then
      raise exception 'Choose a valid username' using errcode = '22023';
    end if;
    new.username := lower(regexp_replace(btrim(new.username), '^@', ''));
    if new.username is distinct from old.username then
      if old.username_changed_at is not null and old.username_changed_at > now() - interval '30 days' then
        raise exception 'You can change your username every 30 days' using errcode = '22023';
      end if;
      new.username_changed_at := now();
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.guard_username_change() from public, anon, authenticated;
create trigger guard_username_change before update of username on public.profiles
for each row execute function private.guard_username_change();

-- A boolean-only availability check, without exposing unrelated member profiles.
create function private.username_available(p_username text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  u uuid := private.require_active_user();
  n text := lower(regexp_replace(btrim(p_username), '^@', ''));
begin
  if n is null or n !~ '^[a-z0-9_]{3,24}$' or left(n,3) = 'll_'
     or n in ('admin','administrator','founder','loveline','support','moderator','official','system','security') then
    return false;
  end if;
  return not exists (select 1 from public.profiles where username = n and id <> u);
end;
$$;
revoke all on function private.username_available(text) from public, anon;
grant execute on function private.username_available(text) to authenticated;
create function public.username_available(p_username text) returns boolean
language sql stable security invoker set search_path = '' as $$
  select private.username_available(p_username);
$$;
revoke all on function public.username_available(text) from public, anon;
grant execute on function public.username_available(text) to authenticated;

-- Preserve the old contact RPC and all restrictions; only enrich its existing rows.
create function private.directory_with_usernames()
returns table(id uuid, display_name text, email text, avatar_path text, username text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_active_user();
  return query select d.id, d.display_name, d.email, d.avatar_path, p.username
  from public.list_directory() d left join public.profiles p on p.id=d.id;
end;
$$;
revoke all on function private.directory_with_usernames() from public, anon;
grant execute on function private.directory_with_usernames() to authenticated;
create function public.list_directory_with_usernames()
returns table(id uuid, display_name text, email text, avatar_path text, username text)
language sql stable security invoker set search_path = '' as $$
  select * from private.directory_with_usernames();
$$;
revoke all on function public.list_directory_with_usernames() from public, anon;
grant execute on function public.list_directory_with_usernames() to authenticated;
commit;
