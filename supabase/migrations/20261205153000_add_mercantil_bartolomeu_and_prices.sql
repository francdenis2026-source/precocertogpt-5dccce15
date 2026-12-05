-- Novo estabelecimento: Mercantil Bartolomeu (J B A Pereira ME), Feijó/AC.
insert into public.establishments (id, name, slug, neighborhood, kind, brand_color, short_description, address, city, state, is_demo)
select '94dab876-c921-46c5-97b0-b71cdf9f5ccc', 'MERCANTIL BARTOLOMEU', 'mercantil-bartolomeu', 'Centro', 'market', '#2F6B4F',
       'Mercantil em Feijó com ofertas monitoradas no PreçoCerto.',
       '{"city":"Feijó","state":"AC","number":"351","street":"Travessa Mendes de Sá","country":"Brasil","postal_code":"69960-000","neighborhood":"Centro"}'::jsonb,
       'Feijó', 'AC', false
where not exists (select 1 from public.establishments where id = '94dab876-c921-46c5-97b0-b71cdf9f5ccc' or slug = 'mercantil-bartolomeu');

-- Mercantil Bartolomeu: preços da pré-venda 225169 de 05/12/2026.
-- Idempotente: cria produtos ausentes e atualiza só o preço mais recente da loja,
-- guardando o valor anterior em previous_value quando o preço muda.

insert into public.products (name, brand, category, size, unit, slug)
select v.name, v.brand, v.category, v.size, v.unit, v.slug
from (values
  ('Creme de Leite Triângulo TP 200g', 'Triângulo', 'laticinios', '200g', 'un', 'creme-de-leite-triangulo-tp-200g'),
  ('Biscoito Bulnez Maria 300g', 'Bulnez', 'biscoitos', '300g', 'un', 'biscoito-bulnez-maria-300g'),
  ('Protetor para Fogão 12 unidades', '—', 'utilidades', '12un', 'un', 'protetor-para-fogao-12-unidades'),
  ('Semente de Chia Vitalin Sem Glúten', 'Vitalin', 'mercearia', 'un', 'un', 'semente-de-chia-vitalin-sem-gluten')
) as v(name, brand, category, size, unit, slug)
where not exists (select 1 from public.products p where p.slug = v.slug);

with desired(slug, value) as (
  values
    ('aveia-em-flocos-finos-quaker-165g', 7::numeric),
    ('creme-de-leite-triangulo-tp-200g', 3.5),
    ('goiabada-predilecta-250g', 7),
    ('biscoito-bulnez-maria-300g', 6),
    ('protetor-para-fogao-12-unidades', 20),
    ('semente-de-chia-vitalin-sem-gluten', 18)
),
resolved as (
  select distinct on (d.slug) p.id as product_id, d.value, '94dab876-c921-46c5-97b0-b71cdf9f5ccc'::uuid as establishment_id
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
