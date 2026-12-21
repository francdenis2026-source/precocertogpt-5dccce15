import type { Product } from "./catalog";
import { hasProfessionalProductPhoto, resolveProductImage } from "./productImageResolver";

/** Duração de cada ciclo da vitrine. */
export const ROTATION_MS = 60 * 60 * 1000;

/** Índice do ciclo atual — muda a cada 60 minutos e é igual para todos. */
export function currentCycle(now = Date.now()) {
  return Math.floor(now / ROTATION_MS);
}

/** Milissegundos até o próximo ciclo. */
export function msUntilNextCycle(now = Date.now()) {
  return ROTATION_MS - (now % ROTATION_MS);
}

// Gerador determinístico: o mesmo ciclo produz sempre a mesma vitrine, então
// dois visitantes veem a mesma coisa e um recarregar não embaralha tudo.
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], random: () => number) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const storeKey = (product: Product) =>
  (product.establishment || "").trim().toLowerCase() || "sem-estabelecimento";

const normalizeIdentity = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .trim();

const productKey = (product: Product) =>
  normalizeIdentity(
    [product.name, product.brand, product.size].filter(Boolean).join(" "),
  ) || String(product.id);

const imageKey = (product: Product) =>
  resolveProductImage(product)?.split("?")[0].toLowerCase() ||
  `sem-imagem:${productKey(product)}`;

/**
 * Monta a vitrine do ciclo.
 *
 * A homepage aceita somente produtos com preço e foto real vinculada ao
 * cadastro. Fallbacks, imagens inferidas e placeholders ficam restritos à
 * busca e aos catálogos, onde não comprometem a curadoria visual da vitrine.
 *
 * A repartição entre estabelecimentos evita que sortear produtos direto
 * favoreceria quem tem catálogo maior — uma loja com quarenta itens apareceria
 * muito mais que uma com cinco. Aqui a vitrine é montada em rodadas: cada
 * rodada percorre os estabelecimentos e tira um produto de cada, então todos
 * aparecem antes que qualquer um repita.
 */
export function buildFeatured(products: Product[], cycle: number, size = 6) {
  const comPreco = products.filter((product) =>
    product.minPrice > 0 && hasProfessionalProductPhoto(product),
  );
  // A ordenação torna o resultado independente da ordem recebida da API.
  const elegiveis = [...comPreco].sort((a, b) =>
    productKey(a).localeCompare(productKey(b), "pt-BR"),
  );
  if (!elegiveis.length) return [];

  const random = mulberry32(cycle * 2654435761);

  const porLoja = new Map<string, Product[]>();
  for (const product of elegiveis) {
    const key = storeKey(product);
    const lista = porLoja.get(key);
    if (lista) lista.push(product);
    else porLoja.set(key, [product]);
  }

  // Ordem das lojas e ordem interna de cada uma variam por ciclo, para que a
  // vitrine não comece sempre pelo mesmo estabelecimento.
  const lojas = shuffle([...porLoja.keys()].sort(), random).map((key) =>
    shuffle(porLoja.get(key)!, random),
  );

  const escolhidos: Product[] = [];
  const produtosUsados = new Set<string>();
  const imagensUsadas = new Set<string>();
  const candidatos: Product[] = [];
  for (let rodada = 0; ; rodada += 1) {
    let encontrou = false;
    for (const fila of lojas) {
      const produto = fila[rodada];
      if (!produto) continue;
      candidatos.push(produto);
      encontrou = true;
    }
    if (!encontrou) break;
  }

  // Hoje só um punhado de estabelecimentos tem foto profissional cadastrada
  // (exigida acima), então sem um teto por loja a vitrine inteira saía do
  // mesmo negócio — ex.: só hambúrgueres, porque só as lanchonetes tinham
  // fotos prontas. Limita quantos itens de uma mesma loja entram, mesmo que
  // isso deixe a vitrine com menos de `size` itens.
  const porLojaEscolhidos = new Map<string, number>();
  const tetoPorLoja = Math.max(1, Math.ceil(size / Math.max(2, lojas.length)));

  for (const produto of candidatos) {
    if (escolhidos.length >= size) break;
    const chaveProduto = productKey(produto);
    const chaveImagem = imageKey(produto);
    // O mesmo item pode existir em várias lojas e variantes podem apontar
    // para o mesmo arquivo. A vitrine mostra cada identidade visual uma vez.
    if (produtosUsados.has(chaveProduto) || imagensUsadas.has(chaveImagem))
      continue;
    const chaveLoja = storeKey(produto);
    const usadosDaLoja = porLojaEscolhidos.get(chaveLoja) || 0;
    if (usadosDaLoja >= tetoPorLoja) continue;
    escolhidos.push(produto);
    produtosUsados.add(chaveProduto);
    imagensUsadas.add(chaveImagem);
    porLojaEscolhidos.set(chaveLoja, usadosDaLoja + 1);
  }

  return escolhidos;
}

const recencyDay = (iso?: string) => {
  const at = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(at) ? new Date(at).toLocaleDateString("en-CA", { timeZone: "America/Rio_Branco" }) : "";
};

/** Data mais recente do produto: preço capturado ou cadastro no catálogo. */
export const productRecency = (product: Product) => {
  const captured = Date.parse(product.capturedAt);
  const created = product.createdAt ? Date.parse(product.createdAt) : NaN;
  return Math.max(Number.isFinite(captured) ? captured : 0, Number.isFinite(created) ? created : 0);
};

/**
 * Vitrine da home por novidade: produtos cadastrados ou com preço atualizado
 * mais recentemente vêm primeiro. Dentro do mesmo dia, sobe quem tem foto
 * própria e quem teve o preço alterado, para a vitrine ficar bonita e útil.
 */
export function buildRecentShowcase(products: Product[], size = 8) {
  const rank = (product: Product) => {
    const changed = product.previousPrice !== undefined && Math.abs(product.previousPrice - product.minPrice) >= 0.005;
    return (hasProfessionalProductPhoto(product) ? 0 : 2) + (changed ? 0 : 1);
  };
  const ordered = products
    .filter((product) => product.minPrice > 0 && productRecency(product) > 0)
    .map((product) => ({ product, day: recencyDay(new Date(productRecency(product)).toISOString()), rank: rank(product) }))
    .sort((a, b) =>
      b.day.localeCompare(a.day) ||
      a.rank - b.rank ||
      productRecency(b.product) - productRecency(a.product) ||
      productKey(a.product).localeCompare(productKey(b.product), "pt-BR"));

  const chosen: Product[] = [];
  const seen = new Set<string>();
  for (const { product } of ordered) {
    if (chosen.length >= size) break;
    const key = productKey(product);
    if (seen.has(key)) continue;
    seen.add(key);
    chosen.push(product);
  }
  return chosen;
}
