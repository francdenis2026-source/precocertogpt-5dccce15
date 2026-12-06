-- Comercial Vanderley - NFC-e 103693 de 05/12/2026
-- Idempotente: cria produtos ausentes e atualiza só o preço mais recente da loja,
-- guardando o valor anterior em previous_value quando o preço muda.

insert into public.products (name, brand, category, size, unit, slug)
select v.name, v.brand, v.category, v.size, v.unit, v.slug
from (values
  ('Doce de Soro de Leite Tempos 300g', 'Tempos', 'laticinios', '300g', 'un', 'doce-de-soro-de-leite-tempos-300g'),
  ('Frango Sabbor (Kg)', 'Sabbor', 'acougue', 'kg', 'kg', 'frango-sabbor-kg'),
  ('Sabonete Albany Homem Antibac 4 em 1 85g', 'Albany', 'higiene', '85g', 'un', 'sabonete-albany-homem-antibac-4-em-1-85g'),
  ('Sabonete Albany Perfumes da Natureza Lavanda Delicada 85g', 'Albany', 'higiene', '85g', 'un', 'sabonete-albany-perfumes-da-natureza-lavanda-delicada-85g'),
  ('Desodorante Herbíssimo Sensitive 55g', 'Herbíssimo', 'higiene', '55g', 'un', 'desodorante-herbissimo-sensitive-55g')
) as v(name, brand, category, size, unit, slug)
where not exists (select 1 from public.products p where p.slug = v.slug);

with desired(slug, value) as (
  values
    ('achocolatado-nescau-nestle-350g', 6.99::numeric),
    ('composto-lacteo-dobon-400g', 13.99),
    ('arroz-miragina-branco-1kg', 6),
    ('lamen-nissin-galinha-85g', 3),
    ('doce-de-soro-de-leite-tempos-300g', 7),
    ('id:ac9aa908-b616-471e-af9e-0889b215af91', 17),
    ('frango-sabbor-kg', 14.99),
    ('sabonete-albany-homem-antibac-4-em-1-85g', 2.5),
    ('sabonete-albany-perfumes-da-natureza-lavanda-delicada-85g', 2.5),
    ('desodorante-herbissimo-sensitive-55g', 7),
    ('salsicha-kg', 10.99),
    ('cebola-kg', 11.5),
    ('id:586cdeb6-e64d-4c19-bdb8-44cea349b06e', 14.99),
    ('id:6d6f60f4-a066-49d6-815d-ef6539686b45', 13.99),
    ('calabresa-sabbor-kg', 28.99),
    ('cerveja-amstel-lata-269ml-cx-12', 36)
),
resolved as (
  select distinct on (d.slug) p.id as product_id, d.value, '555544d3-d211-4125-8bdb-70351e768b63'::uuid as establishment_id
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
