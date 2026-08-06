-- ScholarTrack HQ — initial schema
-- One row per "sync code" (mirrors the identity system used by the budget
-- tracker app). All of an account's applications/stages/profile live in a
-- single JSONB blob, synced across devices that share the same code.

create table if not exists public.scholartrack (
  sync_code   text primary key,
  data        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Keep updated_at current on every write
create or replace function public.scholartrack_set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_scholartrack_updated_at on public.scholartrack;
create trigger trg_scholartrack_updated_at
  before update on public.scholartrack
  for each row execute function public.scholartrack_set_updated_at();

-- Row Level Security
-- Same model as the budget tracker: the anon/public key can read and write
-- any row, and the sync code itself (long, random, known only to whoever
-- you share it with) is what keeps one person's data separate from
-- another's. Don't use a guessable code, and don't publish it.
alter table public.scholartrack enable row level security;

drop policy if exists "public read" on public.scholartrack;
create policy "public read"
  on public.scholartrack for select
  using (true);

drop policy if exists "public insert" on public.scholartrack;
create policy "public insert"
  on public.scholartrack for insert
  with check (true);

drop policy if exists "public update" on public.scholartrack;
create policy "public update"
  on public.scholartrack for update
  using (true)
  with check (true);

-- Enable realtime for cross-device sync
alter publication supabase_realtime add table public.scholartrack;
