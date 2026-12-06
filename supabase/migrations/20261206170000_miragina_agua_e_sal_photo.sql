-- Bolacha Miragina Água e Sal 330g: foto real da embalagem (enviada pelo dono em 06/12/2026),
-- marca, categoria e tamanho nos três cadastros do mesmo produto.
update public.products
set brand = 'Miragina', category = 'biscoitos', size = '330g', unit = 'un',
    image_url = '/images/produtos/bolacha-miragina-agua-e-sal-330g.webp?v=20261206'
where id in ('b9f49ba5-7726-4cb1-a9f4-2a5531d1d556',
             'a17e9a14-fa72-4b28-8f00-4d79c942c1e6',
             '84232df8-17dc-4de5-8733-2600607f9c3a');

-- Preço do Comercial Central confirmado no pedido 036236 (06/12/2026).
update public.prices set captured_at = '2026-12-06T16:30:00Z'
where product_id = 'a17e9a14-fa72-4b28-8f00-4d79c942c1e6'
  and establishment_id = '2148aff3-4b80-4b0d-adf8-a06e50e3c2c4' and value = 5.50;
