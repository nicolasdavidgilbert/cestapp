-- Realtime Authorization for Cesta++ on Supabase (private broadcast channels).
--
-- Supabase evaluates these policies when a client joins a topic (not per event),
-- so they may only depend on the topic, the JWT and messages.extension.
--
-- Channels:
--   list:<uuid>          list collaborators (owner + shared members)
--   user:<uuid>:lists    dashboard refresh pings for one user
--
-- Behaviour kept from InsForge: any signed-in user may *send* a dashboard ping
-- to another user's channel (sharing, accepting invites, removing members),
-- but only that user may *receive* it. A ping only asks the client to refetch
-- data, which RLS still protects.

drop policy if exists cesta_realtime_select on realtime.messages;
drop policy if exists cesta_realtime_insert on realtime.messages;

create policy cesta_realtime_select on realtime.messages
  for select to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and public.can_access_realtime_channel((select realtime.topic()))
  );

create policy cesta_realtime_insert on realtime.messages
  for insert to authenticated
  with check (
    realtime.messages.extension = 'broadcast'
    and (
      public.can_access_realtime_channel((select realtime.topic()))
      or (select realtime.topic()) ~ '^user:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}:lists$'
    )
  );
