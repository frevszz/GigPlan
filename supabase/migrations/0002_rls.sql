-- Row Level Security policies using Clerk JWT sub claim (third-party auth)

grant select, insert, update, delete on
  public.profiles,
  public.class_schedules,
  public.blocked_dates,
  public.jobs,
  public.job_blocks,
  public.agent_runs,
  public.agent_steps,
  public.pending_actions,
  public.client_drafts,
  public.chat_threads,
  public.chat_messages
to authenticated;

alter table public.profiles enable row level security;
alter table public.class_schedules enable row level security;
alter table public.blocked_dates enable row level security;
alter table public.jobs enable row level security;
alter table public.job_blocks enable row level security;
alter table public.agent_runs enable row level security;
alter table public.agent_steps enable row level security;
alter table public.pending_actions enable row level security;
alter table public.client_drafts enable row level security;
alter table public.chat_threads enable row level security;
alter table public.chat_messages enable row level security;

create policy "profiles_select_own" on public.profiles
  for select to authenticated using (id = ((select auth.jwt()) ->> 'sub'));
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (id = ((select auth.jwt()) ->> 'sub'));
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = ((select auth.jwt()) ->> 'sub'))
  with check (id = ((select auth.jwt()) ->> 'sub'));
create policy "profiles_delete_own" on public.profiles
  for delete to authenticated using (id = ((select auth.jwt()) ->> 'sub'));

create policy "class_schedules_select_own" on public.class_schedules
  for select to authenticated using (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "class_schedules_insert_own" on public.class_schedules
  for insert to authenticated with check (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "class_schedules_update_own" on public.class_schedules
  for update to authenticated
  using (user_id = ((select auth.jwt()) ->> 'sub'))
  with check (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "class_schedules_delete_own" on public.class_schedules
  for delete to authenticated using (user_id = ((select auth.jwt()) ->> 'sub'));

create policy "blocked_dates_select_own" on public.blocked_dates
  for select to authenticated using (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "blocked_dates_insert_own" on public.blocked_dates
  for insert to authenticated with check (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "blocked_dates_update_own" on public.blocked_dates
  for update to authenticated
  using (user_id = ((select auth.jwt()) ->> 'sub'))
  with check (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "blocked_dates_delete_own" on public.blocked_dates
  for delete to authenticated using (user_id = ((select auth.jwt()) ->> 'sub'));

create policy "jobs_select_own" on public.jobs
  for select to authenticated using (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "jobs_insert_own" on public.jobs
  for insert to authenticated with check (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "jobs_update_own" on public.jobs
  for update to authenticated
  using (user_id = ((select auth.jwt()) ->> 'sub'))
  with check (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "jobs_delete_own" on public.jobs
  for delete to authenticated using (user_id = ((select auth.jwt()) ->> 'sub'));

create policy "job_blocks_select_own" on public.job_blocks
  for select to authenticated using (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "job_blocks_insert_own" on public.job_blocks
  for insert to authenticated with check (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "job_blocks_update_own" on public.job_blocks
  for update to authenticated
  using (user_id = ((select auth.jwt()) ->> 'sub'))
  with check (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "job_blocks_delete_own" on public.job_blocks
  for delete to authenticated using (user_id = ((select auth.jwt()) ->> 'sub'));

create policy "agent_runs_select_own" on public.agent_runs
  for select to authenticated using (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "agent_runs_insert_own" on public.agent_runs
  for insert to authenticated with check (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "agent_runs_update_own" on public.agent_runs
  for update to authenticated
  using (user_id = ((select auth.jwt()) ->> 'sub'))
  with check (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "agent_runs_delete_own" on public.agent_runs
  for delete to authenticated using (user_id = ((select auth.jwt()) ->> 'sub'));

create policy "agent_steps_select_own" on public.agent_steps
  for select to authenticated using (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "agent_steps_insert_own" on public.agent_steps
  for insert to authenticated with check (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "agent_steps_update_own" on public.agent_steps
  for update to authenticated
  using (user_id = ((select auth.jwt()) ->> 'sub'))
  with check (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "agent_steps_delete_own" on public.agent_steps
  for delete to authenticated using (user_id = ((select auth.jwt()) ->> 'sub'));

create policy "pending_actions_select_own" on public.pending_actions
  for select to authenticated using (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "pending_actions_insert_own" on public.pending_actions
  for insert to authenticated with check (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "pending_actions_update_own" on public.pending_actions
  for update to authenticated
  using (user_id = ((select auth.jwt()) ->> 'sub'))
  with check (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "pending_actions_delete_own" on public.pending_actions
  for delete to authenticated using (user_id = ((select auth.jwt()) ->> 'sub'));

create policy "client_drafts_select_own" on public.client_drafts
  for select to authenticated using (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "client_drafts_insert_own" on public.client_drafts
  for insert to authenticated with check (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "client_drafts_update_own" on public.client_drafts
  for update to authenticated
  using (user_id = ((select auth.jwt()) ->> 'sub'))
  with check (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "client_drafts_delete_own" on public.client_drafts
  for delete to authenticated using (user_id = ((select auth.jwt()) ->> 'sub'));

create policy "chat_threads_select_own" on public.chat_threads
  for select to authenticated using (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "chat_threads_insert_own" on public.chat_threads
  for insert to authenticated with check (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "chat_threads_update_own" on public.chat_threads
  for update to authenticated
  using (user_id = ((select auth.jwt()) ->> 'sub'))
  with check (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "chat_threads_delete_own" on public.chat_threads
  for delete to authenticated using (user_id = ((select auth.jwt()) ->> 'sub'));

create policy "chat_messages_select_own" on public.chat_messages
  for select to authenticated using (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "chat_messages_insert_own" on public.chat_messages
  for insert to authenticated with check (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "chat_messages_update_own" on public.chat_messages
  for update to authenticated
  using (user_id = ((select auth.jwt()) ->> 'sub'))
  with check (user_id = ((select auth.jwt()) ->> 'sub'));
create policy "chat_messages_delete_own" on public.chat_messages
  for delete to authenticated using (user_id = ((select auth.jwt()) ->> 'sub'));
