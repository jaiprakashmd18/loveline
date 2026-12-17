# Founder inbox posting
Apply the founder-inbox-posts migration before provisioning a publisher. Substitute the verified, active Loveline account's email below and run as a database operator. This binds permission to its existing user ID. It does not add the member to Loveline, change their role, or authorize announcement emails.

```sql
insert into private.founder_inbox_publishers (user_id)
select u.id
from auth.users u
join public.profiles p on p.id = u.id
join public.authorized_emails a on a.id = p.authorized_email_id
where lower(u.email) = lower('replace-with-verified-publisher@example.com')
  and lower(u.email) = lower(a.email)
  and a.status = 'active' and u.email_confirmed_at is not null
on conflict do nothing
returning user_id;
```

Check the grant if no row is returned. Remove the grant by deleting its user ID from the same private table. The existing founder admin also retains posting access. Regular members can read posts but cannot reply or publish. Use a disposable database for posting tests; a production post is visible to every active member.
