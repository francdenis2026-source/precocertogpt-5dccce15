-- Atualização de preços do Comercial Vanderley a partir da nota de 28/11/2026 (pedido 528070).
-- Idempotente: cria produtos ausentes e atualiza só o preço mais recente da loja,
-- guardando o valor anterior em previous_value quando o preço muda.

insert into public.products (name, brand, category, size, unit, slug)
select v.name, v.brand, v.category, v.size, v.unit, v.slug
from (values
  ('Pedra Sanitária Sanymax', 'Sanymax', 'limpeza', 'un', 'un', 'pedra-sanitaria-sanymax'),
  ('Óleo Lubrificante Havoline 4T para Motocicleta 20W-50 1L', 'Havoline', 'outros', '1L', 'un', 'oleo-lubrificante-havoline-4t-para-motocicleta-20w-50-1l'),
  ('Filme de PVC Wyda 30m x 28cm', 'Wyda', 'utilidades', '30m', 'un', 'filme-de-pvc-wyda-30m-x-28cm'),
  ('Sabão em Pó Tixan Ypê Primavera Sachê 4kg', 'Ypê', 'limpeza', '4kg', 'un', 'sabao-em-po-tixan-ype-primavera-sache-4kg'),
  ('Kit Niely Gold Salva Fio Antiquebra Shampoo 275ml + Condicionador 175ml', 'Niely', 'cabelo', '275ml+175ml', 'un', 'kit-niely-gold-salva-fio-antiquebra-shampoo-275ml-condicionador-175ml'),
  ('Amaciante Downy Concentrado Lírios do Campo 500ml', 'Downy', 'limpeza', '500ml', 'un', 'amaciante-downy-concentrado-lirios-do-campo-500ml'),
  ('Desinfetante Zupp Pinho Tradicional 1L', 'Zupp', 'limpeza', '1L', 'un', 'desinfetante-zupp-pinho-tradicional-1l'),
  ('Limpador Casa & Perfume Mistero di Amore 2L', 'Casa & Perfume', 'limpeza', '2L', 'un', 'limpador-casa-perfume-mistero-di-amore-2l'),
  ('Papel Higiênico Mili Bianco Perfumado 12 rolos 60m', 'Mili', 'papel_descartaveis', '12x60m', 'un', 'papel-higienico-mili-bianco-perfumado-12-rolos-60m'),
  ('Desodorante Roll-on Avon On Duty Care Redutor de Pelos 48ml', 'Avon', 'higiene', '48ml', 'un', 'desodorante-roll-on-avon-on-duty-care-redutor-de-pelos-48ml'),
  ('Desodorante Roll-on Avon Invisible 50ml', 'Avon', 'higiene', '50ml', 'un', 'desodorante-roll-on-avon-invisible-50ml'),
  ('Desodorante Roll-on Avon Lov U 48ml', 'Avon', 'higiene', '48ml', 'un', 'desodorante-roll-on-avon-lov-u-48ml'),
  ('Manteiga Segredo de Minas 500g', 'Segredo de Minas', 'laticinios', '500g', 'un', 'manteiga-segredo-de-minas-500g'),
  ('Refresco Teen Mais Abacaxi 200g', 'Teen Mais', 'bebidas_em_po', '200g', 'un', 'refresco-teen-mais-abacaxi-200g'),
  ('Refresco Teen Mais Uva 200g', 'Teen Mais', 'bebidas_em_po', '200g', 'un', 'refresco-teen-mais-uva-200g'),
  ('Arroz Urbano Parboilizado 1kg', 'Urbano', 'mercearia', '1kg', 'un', 'arroz-urbano-parboilizado-1kg'),
  ('Sal Marinho Integral Vitao 1kg', 'Vitao', 'condimentos', '1kg', 'un', 'sal-marinho-integral-vitao-1kg'),
  ('Kit Elseve Cachos Longos dos Sonhos Shampoo 375ml + Condicionador 170ml', 'Elseve', 'cabelo', '375ml+170ml', 'un', 'kit-elseve-cachos-longos-dos-sonhos-shampoo-375ml-condicionador-170ml')
) as v(name, brand, category, size, unit, slug)
where not exists (select 1 from public.products p where p.slug = v.slug);

with desired(slug, value) as (
  values
    ('filezinho-de-peito-sadia', 26::numeric),
    ('id:6d6f60f4-a066-49d6-815d-ef6539686b45', 13.99),
    ('cebola-kg', 11.5),
    ('id:586cdeb6-e64d-4c19-bdb8-44cea349b06e', 14.99),
    ('laranja-kg', 11.99),
    ('pedra-sanitaria-sanymax', 2.5),
    ('oleo-lubrificante-havoline-4t-para-motocicleta-20w-50-1l', 45),
    ('filme-de-pvc-wyda-30m-x-28cm', 9),
    ('incenso-especial-30-pecas', 8),
    ('sabao-em-po-tixan-ype-primavera-sache-4kg', 54),
    ('kit-niely-gold-salva-fio-antiquebra-shampoo-275ml-condicionador-175ml', 28),
    ('amaciante-downy-concentrado-lirios-do-campo-500ml', 11.99),
    ('inseticida-buzz-off-multi-eucalipto-400ml', 13.99),
    ('desinfetante-zupp-pinho-tradicional-1l', 7),
    ('limpador-casa-perfume-mistero-di-amore-2l', 18),
    ('papel-higienico-mili-bianco-perfumado-12-rolos-60m', 24),
    ('oleo-de-soja-soya-concordia-pet-900ml', 8.99),
    ('biscoito-doce-miragina-330g', 5.5),
    ('biscoito-miragina-agua-e-sal-330g', 5),
    ('leite-em-po-ninho-integral-380g', 22.99),
    ('desodorante-roll-on-avon-on-duty-care-redutor-de-pelos-48ml', 7),
    ('desodorante-roll-on-avon-invisible-50ml', 7),
    ('desodorante-roll-on-avon-lov-u-48ml', 7),
    ('macarrao-espaguete-miragina-semola-500g', 4.5),
    ('achocolatado-nescau-nestle-350g', 7.99),
    ('manteiga-segredo-de-minas-500g', 28),
    ('leite-integral-italac-1l', 9),
    ('cafe-pilao-vacuo-tradicional-250g', 18.99),
    ('cafe-marata-tradicional-torrado-e-moido-250g', 18.99),
    ('refresco-teen-mais-abacaxi-200g', 5.99),
    ('refresco-teen-mais-uva-200g', 5.99),
    ('farinha-de-trigo-dona-benta-tradicional-1kg-2', 7.5),
    ('arroz-urbano-parboilizado-1kg', 7),
    ('acucar-cristal-itamarati-1kg', 3.5),
    ('sal-marinho-integral-vitao-1kg', 10),
    ('flocao-nutrivita-500g', 3.5),
    ('kit-elseve-cachos-longos-dos-sonhos-shampoo-375ml-condicionador-170ml', 44)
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
