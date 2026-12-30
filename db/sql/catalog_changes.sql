-- PENDENTE: ainda não aplicado em produção (aguarda aprovação do Franc). Sem ele o
-- site funciona, mas baixa as tabelas completas quando o banco responde.
--
-- Registro enxuto do que mudou no catálogo público.
--
-- O site carrega uma cópia estática do catálogo (public/catalogo/catalogo.json)
-- e pergunta ao banco só o que mudou depois dela. Sem isso, cada visita baixava
-- ~2,5 MB do Supabase, e a cota de tráfego do plano gratuito (5 GB/mês) acabava.
--
-- Guarda uma linha por registro (não um histórico), então nunca passa do total
-- de linhas das três tabelas. Expõe apenas ids que já são de leitura pública.
-- Para desfazer: drop dos três gatilhos, da função e da tabela.

create sequence if not exists public.catalog_changes_seq;

create table if not exists public.catalog_changes (
  table_name text not null check (table_name in ('establishments', 'products', 'prices')),
  row_id uuid not null,
  seq bigint not null default nextval('public.catalog_changes_seq'),
  primary key (table_name, row_id)
);

create index if not exists catalog_changes_seq_idx on public.catalog_changes (seq);

alter table public.catalog_changes enable row level security;
drop policy if exists "Leitura pública" on public.catalog_changes;
create policy "Leitura pública" on public.catalog_changes for select using (true);
revoke all on public.catalog_changes from anon, authenticated;
grant select on public.catalog_changes to anon, authenticated;
revoke all on sequence public.catalog_changes_seq from anon, authenticated;

create or replace function public.record_catalog_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.catalog_changes (table_name, row_id, seq)
  values (tg_table_name, case when tg_op = 'DELETE' then old.id else new.id end, nextval('public.catalog_changes_seq'))
  on conflict (table_name, row_id) do update set seq = excluded.seq;
  return null;
end;
$$;
revoke all on function public.record_catalog_change() from public, anon, authenticated;

drop trigger if exists record_catalog_change on public.prices;
create trigger record_catalog_change after insert or update or delete on public.prices
  for each row execute function public.record_catalog_change();
drop trigger if exists record_catalog_change on public.products;
create trigger record_catalog_change after insert or update or delete on public.products
  for each row execute function public.record_catalog_change();
drop trigger if exists record_catalog_change on public.establishments;
create trigger record_catalog_change after insert or update or delete on public.establishments
  for each row execute function public.record_catalog_change();
