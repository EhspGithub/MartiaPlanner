-- Run only after the HTTPS endpoint, pg_net and Vault secret are ready.
begin;
do $$ begin
  if not exists(select from vault.decrypted_secrets where name='martia_parent_push' and length(decrypted_secret)>=32)
    or not exists(select from pg_extension where extname='pg_net')
  then raise exception 'Configure Vault and pg_net first'; end if;
end $$;

create or replace function public.martia_parent_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  event_id text;
  payload jsonb;
  prior jsonb;
  secret text;
begin
  if new.is_closed or new.sync_revision<=old.sync_revision or
     new.last_updated_by_uid is distinct from auth.uid() then return new; end if;
  if not exists(select from public.martia_workspace_members
    where workspace_id=new.workspace_id and uid=auth.uid() and status='active' and role='student')
    then return new; end if;
  payload:=new.payload_json::jsonb;
  prior:=old.payload_json::jsonb;
  for event_id in select item->>'id' from jsonb_array_elements(payload->'performance_logs') item
    where (payload->'studentPerformanceIds') ? (item->>'id')
      and not exists(select from jsonb_array_elements(prior->'performance_logs') previous
        where previous->>'id'=item->>'id') loop
  if jsonb_typeof(payload->'performanceRecipients'->event_id)='array' then
    select decrypted_secret into strict secret from vault.decrypted_secrets where name='martia_parent_push';
    perform net.http_post(
      url:='https://us-central1-seventh-pad-7q7xb.cloudfunctions.net/studentSupabase',
      headers:=jsonb_build_object('Content-Type','application/json','x-martia-secret',secret),
      body:=jsonb_build_object('workspace',new.workspace_id,'author',auth.uid(),'event',event_id,'recipients',payload->'performanceRecipients'->event_id),
      timeout_milliseconds:=30000);
  end if;
  end loop;
  return new;
exception when others then
  raise warning 'Parent event enqueue failed (%)',SQLSTATE;
  return new;
end $$;
revoke all on function public.martia_parent_event() from public,anon,authenticated;
create or replace trigger martia_parent_event after update of payload_json on public.martia_workspaces
for each row execute function public.martia_parent_event();
commit;
