-- Junta os cadastros repetidos da Bolacha Miragina Água e Sal 330g num só
-- (autorizado pelo dono em 06/12/2026) e remove o genérico "Bolacha Miragina 330g",
-- criado antes de confirmar pela embalagem que era Água e Sal.
update public.prices
set product_id = 'b9f49ba5-7726-4cb1-a9f4-2a5531d1d556'
where product_id in ('a17e9a14-fa72-4b28-8f00-4d79c942c1e6', '84232df8-17dc-4de5-8733-2600607f9c3a')
  and not exists (
    select 1 from public.prices p2
    where p2.product_id = 'b9f49ba5-7726-4cb1-a9f4-2a5531d1d556'
      and p2.establishment_id = prices.establishment_id
  );

delete from public.prices where product_id in (select id from public.products where slug = 'bolacha-miragina-330g');
delete from public.products where slug = 'bolacha-miragina-330g';
