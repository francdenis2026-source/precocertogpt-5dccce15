-- Comercial Central (Central Super) - pedido 036236 de 06/12/2026
-- Idempotente: cria produtos ausentes e atualiza só o preço mais recente da loja,
-- guardando o valor anterior em previous_value quando o preço muda.

insert into public.products (name, brand, category, size, unit, slug)
select v.name, v.brand, v.category, v.size, v.unit, v.slug
from (values
  ('Bolacha Miragina 330g', 'Miragina', 'biscoitos', '330g', 'un', 'bolacha-miragina-330g'),
  ('Biscoito Wafer Chocolate Marilan 70g', 'Marilan', 'biscoitos', '70g', 'un', 'biscoito-wafer-chocolate-marilan-70g'),
  ('Quibe de Arroz (unidade)', 'Central Super', 'padaria', '1 un', 'un', 'quibe-de-arroz-unidade')
) as v(name, brand, category, size, unit, slug)
where not exists (select 1 from public.products p where p.slug = v.slug);

with desired(slug, value) as (
  values
    ('bolacha-miragina-330g', 5.5::numeric),
    ('id:3f399581-ab92-4f30-a071-0affde28743f', 36),
    ('biscoito-wafer-chocolate-marilan-70g', 3),
    ('feijoada-anglo-430g', 11.5),
    ('quibe-de-arroz-unidade', 5),
    ('guarana-quinari-zero-2l', 6.5),
    ('margarina-deline-250g', 5.5)
),
resolved as (
  select distinct on (d.slug) p.id as product_id, d.value, '2148aff3-4b80-4b0d-adf8-a06e50e3c2c4'::uuid as establishment_id
  from desired d
  join public.products p on (p.slug = d.slug or ('id:' || p.id::text) = d.slug)
  order by d.slug, p.created_at
),
latest as (
  select distinct on (pr.product_id) pr.id, pr.product_id
  from public.prices pr
  join resolved r on r.product_id = pr.product_id and r.establishment_id = pr.establishment_id
  order by pr.product_id, pr.captured_at desc, pr.id desc
),
updated as (
  update public.prices pr
  set previous_value = case when pr.value <> r.value then pr.value else pr.previous_value end,
      value = r.value,
      captured_at = now()
  from resolved r
  join latest l on l.product_id = r.product_id
  where pr.id = l.id
  returning pr.product_id
)
insert into public.prices (product_id, establishment_id, value, previous_value, captured_at)
select r.product_id, r.establishment_id, r.value, null, now()
from resolved r
where not exists (select 1 from latest l where l.product_id = r.product_id);
