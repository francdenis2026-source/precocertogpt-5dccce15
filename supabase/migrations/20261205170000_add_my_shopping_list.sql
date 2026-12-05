-- Minha lista: guarda a lista de compras de cada usuário na conta dele.
create table if not exists public.my_shopping_list (
  user_id uuid primary key references auth.users(id) on delete cascade,
  items jsonb not null default '[]'::jsonb,
  store text not null default 'all',
  sort text not null default 'price',
  updated_at timestamptz not null default now()
);

alter table public.my_shopping_list enable row level security;

drop policy if exists "my_shopping_list_select_own" on public.my_shopping_list;
create policy "my_shopping_list_select_own" on public.my_shopping_list
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "my_shopping_list_insert_own" on public.my_shopping_list;
create policy "my_shopping_list_insert_own" on public.my_shopping_list
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "my_shopping_list_update_own" on public.my_shopping_list;
create policy "my_shopping_list_update_own" on public.my_shopping_list
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "my_shopping_list_delete_own" on public.my_shopping_list;
create policy "my_shopping_list_delete_own" on public.my_shopping_list
  for delete to authenticated using (auth.uid() = user_id);

grant select, insert, update, delete on public.my_shopping_list to authenticated;
