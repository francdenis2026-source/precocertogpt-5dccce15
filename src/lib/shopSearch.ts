/**
 * Motor da busca do site (barra do cabeçalho e página /buscar).
 *
 * Regras, na ordem em que importam para quem está comprando:
 *  1. "óleo" traz óleos antes de sabonete com óleo: primeiro os produtos que
 *     SÃO o termo, depois os que só o citam no nome;
 *  2. dentro de cada grupo, sempre do menor para o maior preço;
 *  3. medidas escritas de qualquer jeito casam ("2 litros" = "2L", "5 kg" = "5kg");
 *  4. erro de digitação não zera a busca: "arros" vira "arroz", com aviso.
 */
import type { Product, StoreRow } from "../data/catalog";
import { dedupeEquivalentProducts, hasMeatIntent, isMeatCategory, matchesQueryFamily, normalizeSearchText } from "./productSearch";

const UNITS: Array<[RegExp, string]> = [
  [/\b(\d+(?: \d+)?) ?(?:litros?|lts?|l)\b/g, "l"],
  [/\b(\d+(?: \d+)?) ?(?:mililitros?|mls?)\b/g, "ml"],
  [/\b(\d+(?: \d+)?) ?(?:quilogramas?|quilos?|kilos?|kgs?)\b/g, "kg"],
  [/\b(\d+(?: \d+)?) ?(?:gramas?|grs?|g)\b/g, "g"],
];
const STOP_WORDS = new Set(["de", "da", "do", "das", "dos", "em", "com", "para", "e", "a", "o"]);
// Palavras que só dizem o tipo da embalagem/gênero; não decidem o que o produto é.
const GENERIC_LEADS = new Set(["refrigerante", "cerveja", "queijo", "suco", "refresco", "energetico"]);

// Quem digita só "leite" quer leite de beber; "leite de coco" vai para os
// relacionados. Vale apenas para a busca de uma palavra: quem escreve
// "leite de coco" recebe leite de coco primeiro.
const OTHER_THINGS: Record<string, RegExp> = {
  leite: /\bleite (?:de |em )?(?:coco|rosas|colonia|condensado|fermentado|corporal|magnesia|aveia)\b/,
  oleo: /\boleo (?:de |para )?(?:alho|pimenta|banana|peroba|argan|amendoas?|ricino|mocoto|girassol cor|capilar|corporal|hidratante|reparador|motor|bronzeador|rosa|copaiba|andiroba|secante|magico)\b|\b(?:capilar|corporal|hidratante|cabelo|unhas?|farmax|lubrificante)\b/,
  agua: /\baguardente\b|\bagua (?:e sal|sanitaria|oxigenada|de coco|micelar|termal|de cheiro|raz)\b/,
};

/** Texto normalizado, com número e unidade colados ("2 litros" → "2l"). */
export function searchText(value: string) {
  let text = normalizeSearchText(value);
  for (const [pattern, unit] of UNITS) text = text.replace(pattern, (_, amount: string) => `${amount.replace(" ", ",")}${unit}`);
  return text;
}

const singular = (word: string) => (word.length > 4 && word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word);

export function queryTokens(query: string) {
  const all = searchText(query).split(" ").filter(Boolean);
  const useful = all.filter(token => !STOP_WORDS.has(token));
  return (useful.length ? useful : all).map(singular);
}

type Entry = { name: string[]; rest: string[]; brand: string[]; category: string; barcode: string };
const entries = new WeakMap<Product, Entry>();

function entryOf(product: Product): Entry {
  let entry = entries.get(product);
  if (!entry) {
    entry = {
      name: searchText(product.name || "").split(" ").filter(Boolean),
      brand: normalizeSearchText(product.brand || "").split(" ").filter(Boolean),
      rest: searchText([product.brand, formatlessCategory(product.category), product.size].filter(Boolean).join(" ")).split(" ").filter(Boolean),
      category: normalizeSearchText(formatlessCategory(product.category)).split(" ").map(singular).join(" "),
      barcode: normalizeSearchText(product.barcode ?? ""),
    };
    entries.set(product, entry);
  }
  return entry;
}

const formatlessCategory = (value?: string) => (value || "").replace(/[_-]+/g, " ");

// "sal" é palavra inteira: não pode achar salgadinho nem salsicha.
const matches = (token: string, word: string) => (token === "sal" ? word === token : word.startsWith(token));
const inWords = (token: string, words: string[]) => words.some(word => matches(token, word));

/** 0 = é o produto procurado; 1 = cita o termo; 2 = só marca ou categoria; -1 = não casa. */
function rank(product: Product, tokens: string[], query: string, meat: boolean): 0 | 1 | 2 | -1 {
  const entry = entryOf(product);
  if (entry.barcode && entry.barcode === tokens.join("")) return 0;
  const otherThing = tokens.length === 1 && OTHER_THINGS[tokens[0]]?.test(entry.name.join(" "));
  if (!otherThing && matchesQueryFamily(product, query)) return 0;
  // Digitou o nome de uma categoria ("limpeza"): quer ver a seção.
  if (entry.category && entry.category === tokens.join(" ")) return 0;
  if (tokens.every(token => inWords(token, entry.name))) {
    let lead = 0;
    while (lead < entry.name.length - 1 && GENERIC_LEADS.has(entry.name[lead])) lead += 1;
    const isTheThing = tokens.some(token => matches(token, entry.name[lead]) || matches(token, entry.name[0]));
    if (otherThing) return 1;
    return isTheThing || inWords(tokens[0], entry.brand) || (meat && isMeatCategory(product)) ? 0 : 1;
  }
  if (tokens.every(token => inWords(token, entry.name) || inWords(token, entry.rest))) {
    // Todas as palavras batem e ao menos uma está no nome (ex.: tipo + marca).
    return tokens.some(token => inWords(token, entry.name)) ? 0 : 2;
  }
  return meat && isMeatCategory(product) ? 2 : -1;
}

/** Distância de edição com troca de letras vizinhas, limitada a `max`. */
function distance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    if (Math.min(...row) > max) return max + 1;
    before = previous;
    previous = row;
  }
  return previous[b.length];
}

type Vocabulary = Map<string, { count: number; label: string }>;
const vocabularies = new WeakMap<Product[], Vocabulary>();

function vocabularyOf(products: Product[]) {
  let words = vocabularies.get(products);
  if (!words) {
    words = new Map();
    for (const product of products) {
      for (const raw of `${product.name} ${product.brand || ""}`.split(/[^\p{L}]+/u)) {
        const key = normalizeSearchText(raw);
        if (key.length < 3) continue;
        const saved = words.get(key);
        if (saved) saved.count += 1;
        else words.set(key, { count: 1, label: raw.toLocaleLowerCase("pt-BR") });
      }
    }
    vocabularies.set(products, words);
  }
  return words;
}

/** Troca palavras que não existem no catálogo pela mais parecida; `null` se nada mudou. */
export function correctQuery(products: Product[], query: string): string | null {
  const words = vocabularyOf(products);
  const known = [...words.keys()];
  let changed = false;
  const fixed = searchText(query).split(" ").map(token => {
    if (token.length < 4 || /\d/.test(token) || STOP_WORDS.has(token) || known.some(word => word.startsWith(singular(token)))) return words.get(token)?.label ?? token;
    const max = token.length >= 7 ? 2 : 1;
    let best: { label: string; far: number; count: number } | null = null;
    for (const [word, info] of words) {
      const far = distance(token, word, max);
      if (far <= max && (!best || far < best.far || (far === best.far && info.count > best.count))) best = { label: info.label, far, count: info.count };
    }
    if (!best) return token;
    changed = true;
    return best.label;
  });
  return changed ? fixed.join(" ") : null;
}

export type ShopSearch = {
  /** Resultados em ordem: primeiro o produto procurado, depois os relacionados. */
  items: Product[];
  /** Quantos dos primeiros itens são o próprio produto procurado. */
  exact: number;
  /** Termo corrigido, quando o digitado não achou nada. */
  corrected: string | null;
};

const isExtra = (product: Product) => normalizeSearchText(product.category || "") === "adicionais";
const priceOf = (product: Product) => (product.minPrice > 0 ? product.minPrice : Number.POSITIVE_INFINITY);

function run(products: Product[], query: string): Omit<ShopSearch, "corrected"> {
  const tokens = queryTokens(query);
  if (!tokens.length) return { items: [], exact: 0 };
  const meat = hasMeatIntent(normalizeSearchText(query));
  const groups: [Product[], Product[], Product[]] = [[], [], []];
  for (const product of products) {
    if (isExtra(product)) continue;
    const at = rank(product, tokens, query, meat);
    if (at !== -1) groups[at].push(product);
  }
  // Só marca/categoria entra quando não há nada melhor.
  if (groups[0].length + groups[1].length) groups[2].length = 0;
  const [same, cited, loose] = groups.map(group => dedupeEquivalentProducts(group)
    .sort((a, b) => priceOf(a) - priceOf(b) || a.name.localeCompare(b.name, "pt-BR")));
  const seen = new Set(same.map(product => product.id));
  const rest = [...cited, ...loose].filter(product => !seen.has(product.id));
  return same.length ? { items: [...same, ...rest], exact: same.length } : { items: rest, exact: rest.length };
}

export function shopSearch(products: Product[], query: string): ShopSearch {
  const direct = run(products, query);
  if (direct.items.length || !query.trim()) return { ...direct, corrected: null };
  const corrected = correctQuery(products, query);
  if (!corrected) return { ...direct, corrected: null };
  const retry = run(products, corrected);
  return retry.items.length ? { ...retry, corrected } : { ...direct, corrected: null };
}

/** Lojas cujo nome casa com o que foi digitado ("vanderley" → Comercial Vanderley). */
export function searchStores(stores: StoreRow[], query: string, limit = 3) {
  const tokens = normalizeSearchText(query).split(" ").filter(token => token.length >= 3 && !STOP_WORDS.has(token));
  if (!tokens.length) return [];
  return stores
    .filter(store => {
      const words = normalizeSearchText(store.name).split(" ");
      return tokens.every(token => words.some(word => word.startsWith(token)));
    })
    .sort((a, b) => b.products - a.products)
    .slice(0, limit);
}
