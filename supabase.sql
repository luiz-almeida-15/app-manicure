-- Tabela única: cada manicure tem uma linha com todos os seus dados.
create table if not exists public.user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_data enable row level security;

drop policy if exists "dona le" on public.user_data;
drop policy if exists "dona cria" on public.user_data;
drop policy if exists "dona altera" on public.user_data;
drop policy if exists "dona apaga" on public.user_data;

create policy "dona le" on public.user_data for select to authenticated using (auth.uid() = user_id);
create policy "dona cria" on public.user_data for insert to authenticated with check (auth.uid() = user_id);
create policy "dona altera" on public.user_data for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "dona apaga" on public.user_data for delete to authenticated using (auth.uid() = user_id);

grant select, insert, update, delete on public.user_data to authenticated;
