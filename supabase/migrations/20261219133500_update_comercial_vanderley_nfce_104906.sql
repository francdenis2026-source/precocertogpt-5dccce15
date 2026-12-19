-- Comercial Vanderley (F V F da Silva) - NFC-e 104906 de 19/12/2026
-- Idempotente: cria produtos ausentes e atualiza só o preço mais recente da loja,
-- guardando o valor anterior em previous_value quando o preço muda.
-- Preços já inseridos direto no Supabase em 19/12/2026 (12 preços, 4 produtos novos);
-- esta migration reaplicada não duplica. O catchup usa o cadastro existente
-- dajuda-catchup-400g, que já tinha preço no Comercial Central.

insert into public.products (name, brand, category, size, unit, slug)
select v.name, v.brand, v.category, v.size, v.unit, v.slug
from (values
  ('Refrigerante Biti Cola Zero PET 2L', 'Biti', 'bebidas', '2l', 'un', 'refrigerante-biti-cola-zero-pet-2l'),
  ('Sardinha Gomes da Costa com Óleo 125g', 'Gomes da Costa', 'mercearia', '125g', 'un', 'sardinha-gomes-da-costa-com-oleo-125g'),
  ('Mortadela Defumada Seara Disfri (Kg)', 'Seara', 'acougue', 'kg', 'kg', 'mortadela-defumada-seara-disfri-kg'),
  ('Queijo Mussarela Italac Fatiado 150g', 'Italac', 'laticinios', '150g', 'un', 'queijo-mussarela-italac-fatiado-150g'),
  ('Calabresa Sadia (Kg)', 'Sadia', 'acougue', 'kg', 'kg', 'calabresa-sadia-kg')
) as v(name, brand, category, size, unit, slug)
where not exists (select 1 from public.products p where p.slug = v.slug);

with desired(slug, value) as (
  values
    ('macarrao-todeschini-spaghetti-500g', 4::numeric),
    ('duzia-de-ovos-12un', 10),
    ('frango-sabbor-kg', 14.99),
    ('lamen-nissin-galinha-85g', 3),
    ('refrigerante-biti-cola-zero-pet-2l', 5),
    ('feijoada-anglo-430g', 15),
    ('dajuda-catchup-400g', 9),
    ('sardinha-gomes-da-costa-com-oleo-125g', 8),
    ('mortadela-defumada-seara-disfri-kg', 44.99),
    ('queijo-mussarela-italac-fatiado-150g', 10),
    ('salsicha-kg', 10.99),
    ('calabresa-sadia-kg', 29.99)
),
resolved as (
  select distinct on (d.slug) p.id as product_id, d.value, '555544d3-d211-4125-8bdb-70351e768b63'::uuid as establishment_id
  from desired d
  join public.products p on p.slug = d.slug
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
