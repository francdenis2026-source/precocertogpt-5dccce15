import { describe, it, expect } from 'vitest';
import { normalize } from '../data/remoteCatalog';
import { buildComparableOffers, findSimilarProducts, isEquivalentProduct, normalizeSearchText, searchProducts, suggestProducts } from '../lib/productSearch';


describe('Normalização de Busca', () => {
  it('deve normalizar acentos corretamente', () => {
    expect(normalize('Maçã')).toBe('maca');
    expect(normalize('Café')).toBe('cafe');
    expect(normalize('Arroz Tio João')).toBe('arroz tio joao');
  });

  it('deve lidar com espaços extras', () => {
    expect(normalize('  Arroz  ')).toBe('arroz');
  });
});

describe('Busca de produtos por relevância', () => {
  const base = {
    slug: '', category: 'Mercearia', size: '1 kg', unit: 'pacote',
    minPrice: 1, avgPrice: 2, maxPrice: 3, storeCount: 1,
    establishmentId: 1, establishmentSlug: 'loja', establishment: 'Loja',
    neighborhood: 'Centro', storeColor: '#000', capturedAt: new Date().toISOString(),
  };
  const products = [
    { ...base, id: 1, name: 'Arroz Tio João Tipo 1', brand: 'Tio João', minPrice: 29.9 },
    { ...base, id: 2, name: 'Arroz Branco Bernardo', brand: 'Bernardo', minPrice: 6.5 },
    { ...base, id: 3, name: 'Feijão Carioca', brand: 'Kicaldo', minPrice: 8.2 },
  ];

  it('encontra palavras fora da ordem e sem acentos', () => {
    expect(searchProducts(products, 'joao arroz').map(p => p.id)).toEqual([1]);
  });

  it('prioriza a melhor correspondência, não apenas o menor preço', () => {
    expect(searchProducts(products, 'arroz tio')[0].id).toBe(1);
  });

  it('normaliza pontuação e espaços repetidos', () => {
    expect(normalizeSearchText('  Café—500g  ')).toBe('cafe 500g');
  });

  it('prevê nomes por prefixo sem aceitar palavras apenas parecidas', () => {
    expect(suggestProducts(products, 'arr ti').map(p => p.id)).toEqual([1]);
    expect(suggestProducts(products, 'arranha')).toEqual([]);
  });

  it('não sugere produtos apenas porque marca ou categoria se parecem com a busca', () => {
    const branded = [{ ...products[2], id: 8, name: 'Biscoito Cream Cracker', brand: 'Arroz Bom', category: 'Arroz' }];
    expect(suggestProducts(branded, 'arroz')).toEqual([]);
  });

  it('consolida o mesmo produto de lojas diferentes na sugestão', () => {
    const duplicated = [...products, { ...products[0], id: 4, establishment: 'Outra Loja', minPrice: 27.9 }];
    const suggestions = suggestProducts(duplicated, 'arroz tio');
    expect(suggestions.filter(p => p.name === 'Arroz Tio João Tipo 1')).toHaveLength(1);
    expect(suggestions[0].minPrice).toBe(27.9);
  });

  it('trata marcas popularizadas e nomes genéricos como a mesma intenção de busca', () => {
    const bebidas = [
      { ...base, id: 20, name: 'Nescau 400g', brand: 'Nestlé', category: 'Bebidas', size: '400 g' },
      { ...base, id: 21, name: 'Achocolatado 3 Corações 400g', brand: '3 Corações', category: 'Mercearia', size: '400 g' },
      { ...base, id: 22, name: 'Chocolate em Pó 50% 400g', brand: 'Marca', category: 'Mercearia', size: '400 g' },
    ];
    expect(searchProducts(bebidas, 'nescau').map(product => product.id)).toEqual(expect.arrayContaining([20, 21]));
    expect(searchProducts(bebidas, 'achocolatado').map(product => product.id)).toEqual(expect.arrayContaining([20, 21]));
    expect(searchProducts(bebidas, 'achocolatado em pó 400g').map(product => product.id)).toEqual(expect.arrayContaining([20, 21]));
    expect(searchProducts(bebidas, 'achocolatado').map(product => product.id)).not.toContain(22);
    expect(suggestProducts(bebidas, 'achocolatado').map(product => product.id)).toEqual(expect.arrayContaining([20, 21]));
  });

  it('reconhece outros sinônimos comerciais seguros', () => {
    const aliases = [
      { ...base, id: 30, name: 'Miojo Nissin Galinha 85g', brand: 'Nissin', size: '85 g' },
      { ...base, id: 31, name: 'Macarrão Instantâneo Carne 85g', brand: 'Outra', size: '85 g' },
      { ...base, id: 32, name: 'Amido de Milho 500g', brand: 'Marca', size: '500 g' },
    ];
    expect(searchProducts(aliases, 'macarrão instantâneo').map(product => product.id)).toEqual(expect.arrayContaining([30, 31]));
    expect(searchProducts(aliases, 'maizena').map(product => product.id)).toContain(32);
  });
});

describe('Produtos similares', () => {
  const base = {
    slug: '', category: 'Mercearia', size: '1 kg', unit: 'pacote',
    minPrice: 1, avgPrice: 2, maxPrice: 3, storeCount: 1,
    establishmentId: 1, establishmentSlug: 'loja', establishment: 'Loja',
    neighborhood: 'Centro', storeColor: '#000', capturedAt: new Date().toISOString(),
  };
  const arroz = { ...base, id: 1, name: 'Arroz Tio João Tipo 1', brand: 'Tio João' };

  it('não trata produtos diferentes da mesma categoria como similares', () => {
    const catalog = [
      arroz,
      { ...base, id: 2, name: 'Feijão Carioca Kicaldo', brand: 'Kicaldo' },
      { ...base, id: 3, name: 'Óleo de Soja Liza', brand: 'Liza' },
    ];
    expect(findSimilarProducts(catalog, arroz)).toEqual([]);
  });

  it('encontra a mesma família de produto mesmo com outra marca', () => {
    const semelhante = { ...base, id: 2, name: 'Arroz Branco Bernardo', brand: 'Bernardo', minPrice: 6.5 };
    const catalog = [arroz, semelhante, { ...base, id: 3, name: 'Feijão Carioca', brand: 'Kicaldo' }];
    expect(findSimilarProducts(catalog, arroz).map(product => product.id)).toEqual([2]);
  });

  it('não cruza produtos com categorias incompatíveis', () => {
    const higiene = { ...base, id: 2, name: 'Óleo Corporal Amêndoas', brand: 'Marca', category: 'Higiene' };
    const cozinha = { ...base, id: 3, name: 'Óleo de Soja Liza', brand: 'Liza' };
    expect(findSimilarProducts([cozinha, higiene], cozinha)).toEqual([]);
  });

  it('remove cadastros duplicados do mesmo produto', () => {
    const duplicado = { ...arroz, id: 2, minPrice: .9 };
    expect(findSimilarProducts([arroz, duplicado], arroz)).toEqual([]);
  });
});

describe('Ranking de preços equivalentes', () => {
  const base = {
    slug: 'arroz-a', category: 'Mercearia', size: '1 kg', unit: 'pacote',
    minPrice: 8, avgPrice: 8, maxPrice: 8, storeCount: 1,
    establishmentId: 1, establishmentSlug: 'loja-a', establishment: 'Loja A',
    neighborhood: 'Centro', storeColor: '#000', capturedAt: new Date().toISOString(),
  };
  const referencia = { ...base, id: 1, name: 'Arroz Branco Marca A', brand: 'Marca A' };

  it('ignora a marca, mas exige família e medida compatíveis', () => {
    const outraMarca = { ...base, id: 2, name: 'Arroz Branco Marca B', brand: 'Marca B', size: '1000 g' };
    const pacoteMaior = { ...base, id: 3, name: 'Arroz Branco Marca C', brand: 'Marca C', size: '5 kg' };
    const outroProduto = { ...base, id: 4, name: 'Feijão Carioca Marca D', brand: 'Marca D' };
    expect(isEquivalentProduct(referencia, outraMarca)).toBe(true);
    expect(isEquivalentProduct(referencia, pacoteMaior)).toBe(false);
    expect(isEquivalentProduct(referencia, outroProduto)).toBe(false);
  });

  it('inclui outros estabelecimentos, ordena por preço e mantém a melhor oferta de cada loja', () => {
    const equivalente = {
      ...base, id: 2, slug: 'arroz-b', name: 'Arroz Branco Marca B', brand: 'Marca B', size: '1000 g',
      establishmentId: 2, establishmentSlug: 'loja-b', establishment: 'Loja B', minPrice: 6.5,
      offers: [
        { establishmentId: 2, establishmentSlug: 'loja-b', establishment: 'Loja B', neighborhood: 'Centro', storeColor: '#111', value: 6.5, capturedAt: base.capturedAt },
        { establishmentId: 1, establishmentSlug: 'loja-a', establishment: 'Loja A', neighborhood: 'Centro', storeColor: '#000', value: 7.5, capturedAt: base.capturedAt },
      ],
    };
    const ranking = buildComparableOffers([referencia, equivalente], referencia);
    expect(ranking.map(item => [item.establishment, item.value])).toEqual([['Loja B', 6.5], ['Loja A', 7.5]]);
    expect(ranking[0].productBrand).toBe('Marca B');
  });

  it('não mistura leite em pó com derivados de leite de mesma gramagem', () => {
    const leiteEmPo = { ...base, id: 10, name: 'LEITE EM PÓ DOBOM 400G', brand: 'Dobom', size: '400 g', category: 'Laticínios' };
    const doceDeLeite = { ...base, id: 11, name: 'Doce de Leite Aurea 400g', brand: 'Aurea', size: '400 g', category: 'Laticínios' };
    const condensado = { ...base, id: 12, name: 'Leite Condensado 395g', brand: 'Italac', size: '395 g', category: 'Laticínios' };
    const leiteOutraMarca = { ...base, id: 13, name: 'Leite em Pó Integral 400g', brand: 'Outra', size: '400 g', category: 'Laticínios' };
    expect(isEquivalentProduct(leiteEmPo, doceDeLeite)).toBe(false);
    expect(isEquivalentProduct(leiteEmPo, condensado)).toBe(false);
    expect(isEquivalentProduct(leiteEmPo, leiteOutraMarca)).toBe(true);
  });

  it('compara Nescau e achocolatado somente quando a medida é compatível', () => {
    const nescau = { ...base, id: 20, name: 'Nescau 400g', brand: 'Nestlé', size: '400 g', category: 'Bebidas' };
    const equivalente = { ...base, id: 21, name: 'Achocolatado 3 Corações 400g', brand: '3 Corações', size: '400 g', category: 'Mercearia' };
    const maior = { ...base, id: 22, name: 'Achocolatado 3 Corações 700g', brand: '3 Corações', size: '700 g', category: 'Mercearia' };
    const chocolate = { ...base, id: 23, name: 'Chocolate em Pó 50% 400g', brand: 'Outra', size: '400 g', category: 'Mercearia' };
    expect(isEquivalentProduct(nescau, equivalente)).toBe(true);
    expect(isEquivalentProduct(nescau, maior)).toBe(false);
    expect(isEquivalentProduct(nescau, chocolate)).toBe(false);
  });
});

describe('Lógica de Filtro', () => {
  const products = [
    { name: 'Arroz Tio João', barcode: '123456789' },
    { name: 'Feijão Kicaldo', barcode: '987654321' },
    { name: 'Maçã Argentina', barcode: '11223344' }
  ];

  it('deve encontrar produto por nome parcial com acento', () => {
    const query = normalize('maca');
    const filtered = products.filter(p => normalize(p.name).includes(query));
    expect(filtered.length).toBe(1);
    expect(filtered[0].name).toBe('Maçã Argentina');
  });

  it('deve encontrar produto por barcode', () => {
    const query = '123456789';
    const filtered = products.filter(p => p.barcode === query || normalize(p.name).includes(normalize(query)));
    expect(filtered.length).toBe(1);
    expect(filtered[0].name).toBe('Arroz Tio João');
  });
});

describe('Produtos de açougue na busca geral e da home', () => {
  const base = {
    slug: '', size: '1 kg', unit: 'kg', avgPrice: 30, maxPrice: 35, storeCount: 1,
    establishmentId: 1, establishmentSlug: 'recanto', establishment: 'Recanto da Carne',
    neighborhood: 'Centro', storeColor: '#000', capturedAt: new Date().toISOString(), brand: '',
  };
  const products = [
    { ...base, id: 10, name: 'Coxão duro (kg)', category: 'acougue', minPrice: 32 },
    { ...base, id: 11, name: 'Frango Sabbor (Kg)', category: 'acougue', minPrice: 13.75 },
    { ...base, id: 12, name: 'Calabresa Defumada (kg)', category: 'acougue', minPrice: 24 },
    { ...base, id: 13, name: 'Arroz Branco 1kg', category: 'mercearia', minPrice: 6 },
  ];
  it('termo do setor encontra os cortes mesmo sem a palavra no nome', () => {
    expect(searchProducts(products, 'carne').map(p => p.id)).toEqual(expect.arrayContaining([10, 11, 12]));
    expect(suggestProducts(products, 'açougue').map(p => p.id)).toEqual(expect.arrayContaining([10, 11, 12]));
  });
  it('frango e calabresa encontram o produto certo', () => {
    expect(searchProducts(products, 'frango')[0].id).toBe(11);
    expect(searchProducts(products, 'calabresa')[0].id).toBe(12);
    expect(suggestProducts(products, 'frango').map(p => p.id)).toContain(11);
  });
});
