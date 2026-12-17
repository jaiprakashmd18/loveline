begin;

-- The delegated member is configured privately by the database operator.
create table private.founder_inbox_publishers (
  user_id uuid primary key references auth.users(id) on delete cascade
);
revoke all on private.founder_inbox_publishers from public, anon, authenticated;

create table public.founder_inbox_posts (
  author_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  body text not null check (length(btrim(body)) between 1 and 1200),
  created_at timestamptz not null default now(),
  primary key (author_id, id)
);
alter table public.founder_inbox_posts enable row level security;
revoke all on public.founder_inbox_posts from public, anon, authenticated;
-- Members can see the post, not the auth identity used to publish it.
grant select (id, body, created_at) on public.founder_inbox_posts to authenticated;
create policy "Active members read founder inbox posts" on public.founder_inbox_posts
  for select to authenticated using ((select private.is_active_user()));

create function public.can_post_to_founder_inbox() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u
    join public.profiles p on p.id = u.id
    join public.authorized_emails a on a.id = p.authorized_email_id
    where u.id = (select auth.uid())
      and u.email_confirmed_at is not null and lower(u.email) = lower(a.email)
      and a.status = 'active' and not private.must_change_password(p.id)
      and (
        (a.role = 'admin' and private.is_official_sender())
        or exists (select 1 from private.founder_inbox_publishers f where f.user_id = u.id)
      )
  );
$$;

create function public.post_to_founder_inbox(p_id uuid, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_body text := btrim(p_body, E' \t\n\r');
begin
  if not public.can_post_to_founder_inbox() then
    raise exception 'Founder inbox posting access required' using errcode = '42501';
  end if;
  if p_id is null or v_body is null or length(v_body) not between 1 and 1200 then
    raise exception 'Enter a message of 1 to 1200 characters' using errcode = '22023';
  end if;
  insert into public.founder_inbox_posts (author_id, id, body)
  values (v_user, p_id, v_body) on conflict do nothing;
end;
$$;

revoke all on function public.can_post_to_founder_inbox(), public.post_to_founder_inbox(uuid, text)
  from public, anon, authenticated;
grant execute on function public.can_post_to_founder_inbox(), public.post_to_founder_inbox(uuid, text)
  to authenticated;

commit;
