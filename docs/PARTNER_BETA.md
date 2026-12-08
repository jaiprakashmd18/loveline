# Loveline partner beta

Apply the widget migration and then `20261208004000_partner_beta.sql` before using the beta flow. Our Space sharing works on the website. The iPhone Home Screen extension requires the signed build described in [Partner Widget](PARTNER_WIDGET.md).

Recruit 20 consenting couples. On iPhone and Android, verify signup and email confirmation in the same browser, invite acceptance into the same chat, refusal of expired or reused links, a message in each direction, and a shared note and photo. If the email opens in a different browser, reopen the original invite link in the browser used for signup. Confirm prompts populate the compose box and require a separate Send action. Keep calls out of promotional material during the beta.

Use the aggregate query below after seven days. It reads only participant IDs and timestamps from existing message records. It collects no message content. “Both returned” uses a message on a subsequent day as the return signal, so it misses read-only visits.

```sql
with cohort as (
  select * from private.partner_beta_pairs
  order by accepted_at
  limit 20
), outcomes as (
  select p.chat,
    count(distinct m.sender_id) = 2 as both_sent,
    count(distinct m.sender_id) filter (
      where m.created_at >= p.accepted_at + interval '1 day'
    ) = 2 as both_returned
  from cohort p left join public.messages m
    on m.conversation_id = p.chat and m.sender_id in (p.inviter,p.partner)
    and m.system_event is null and m.created_at >= p.accepted_at
    and m.created_at < p.accepted_at + interval '7 days'
  where p.accepted_at <= now() - interval '7 days'
  group by p.chat
)
select count(*) as pairs_with_full_week,
  count(*) filter (where both_sent) as both_sent,
  count(*) filter (where both_returned) as both_returned
from outcomes;
```
