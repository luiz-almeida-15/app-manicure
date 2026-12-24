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

-- ---------------------------------------------------------------------
-- Várias manicures (pode rodar de novo sem problema)
-- ---------------------------------------------------------------------

-- Quem não está logada não enxerga nada da tabela.
revoke all on public.user_data from anon;

-- Trava de tamanho: uma conta não consegue encher o banco (5 MB de dados por manicure).
alter table public.user_data drop constraint if exists user_data_tamanho;
alter table public.user_data add constraint user_data_tamanho check (pg_column_size(data) < 5 * 1024 * 1024);

-- "Apagar minha conta" (Minha conta no app): apaga o login e, junto, a linha de dados.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------------
-- Fotos dos trabalhos (pode rodar de novo sem problema)
-- ---------------------------------------------------------------------

-- Espaço privado para as fotos. Cada foto chega comprimida pelo app (até uns 160 KB); acima de 500 KB é recusada.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 500 * 1024, array['image/jpeg'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Quantas fotos a conta já tem (o plano grátis dá 1 GB para todas as manicures juntas).
create or replace function public.minhas_fotos()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) from storage.objects
  where bucket_id = 'fotos' and name like auth.uid()::text || '/%';
$$;

revoke all on function public.minhas_fotos() from public, anon;
grant execute on function public.minhas_fotos() to authenticated;

-- Cada manicure só mexe na própria pasta (fotos/<id dela>/...), com no máximo 1000 fotos.
-- Para mudar o limite, troque aqui e em MAX_FOTOS (fotos.js).
drop policy if exists "fotos: dona ve" on storage.objects;
drop policy if exists "fotos: dona envia" on storage.objects;
drop policy if exists "fotos: dona apaga" on storage.objects;

create policy "fotos: dona ve" on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fotos: dona envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text and public.minhas_fotos() < 1000);
create policy "fotos: dona apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
