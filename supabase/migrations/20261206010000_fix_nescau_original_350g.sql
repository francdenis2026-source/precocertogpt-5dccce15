-- "Nescau Original 350g" estava sem marca e na categoria "outros"; assim não
-- era reconhecido como o mesmo achocolatado das outras lojas.
update public.products set brand = 'Nestlé', category = 'bebidas_em_po'
where name = 'Nescau Original 350g' and (brand is distinct from 'Nestlé' or category is distinct from 'bebidas_em_po');
