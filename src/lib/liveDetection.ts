import type { Product } from "../data/catalog";
import { normalizeSearchText, suggestProducts } from "./productSearch";

/** Distância de edição com limite (para tolerar erros de digitação). */
function lev(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (cur[j] < best) best = cur[j];
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

const STOP = new Set(["de", "do", "da", "dos", "das", "e", "com", "para", "em"]);

/** Pontua o quanto as palavras digitadas se parecem com as do produto (0 = nada). */
function fuzzyScore(words: string[], tokens: string[]) {
  let score = 0, hit = 0;
  for (const t of tokens) {
    let best = 0;
    for (const w of words) {
      if (w === t) { best = 3; break; }
      if (w.startsWith(t)) best = Math.max(best, 2);
      else if (t.length >= 4) {
        const tol = t.length >= 7 ? 2 : 1;
        if (lev(t, w, tol) <= tol || lev(t, w.slice(0, t.length), tol) <= tol) best = Math.max(best, 1);
      }
    }
    if (best) hit++;
    score += best;
  }
  return hit >= Math.ceil(tokens.length / 2) ? score : 0;
}

export type LiveSuggestion = { key: string; name: string; product: Product; minPrice: number; stores: number; fuzzy: boolean };

/**
 * Detecção ao vivo enquanto a pessoa digita: primeiro o que bate (inclusive
 * sinônimos como "miojo" → lámen); se houver pouco resultado, entram os
 * produtos com nome parecido ("nescal" → Nescau, "detergene" → Detergente).
 * Cadastros repetidos do mesmo produto viram uma sugestão só, com o menor preço
 * e quantas lojas têm.
 */
export function liveSuggest(products: Product[], text: string, limit = 8): { exact: boolean; items: LiveSuggestion[] } {
  const q = normalizeSearchText(text);
  const tokens = q.split(" ").filter(t => t && !STOP.has(t));
  if (!tokens.length || q.length < 2) return { exact: true, items: [] };

  const direct = suggestProducts(products, q, 40).filter(p => p.minPrice > 0);
  let pool: Array<{ product: Product; fuzzy: boolean; score: number }> = direct.map((product, i) => ({ product, fuzzy: false, score: 1000 - i }));
  const exact = direct.length > 0;
  if (direct.length < 4) {
    const seen = new Set(direct.map(p => String(p.id)));
    const fuzzy = products
      .filter(p => p.minPrice > 0 && !seen.has(String(p.id)))
      .map(product => ({ product, fuzzy: true, score: fuzzyScore(normalizeSearchText(`${product.name} ${product.brand}`).split(" "), tokens) }))
      .filter(x => x.score > 0)
      .sort((a, b) => b.score - a.score);
    pool = pool.concat(fuzzy.slice(0, 60));
  }

  const groups = new Map<string, LiveSuggestion & { storeSet: Set<string>; score: number }>();
  for (const { product, fuzzy, score } of pool) {
    const key = normalizeSearchText(product.name);
    let g = groups.get(key);
    if (!g) { g = { key, name: product.name, product, minPrice: product.minPrice, stores: 0, fuzzy, storeSet: new Set(), score }; groups.set(key, g); }
    for (const o of product.offers?.length ? product.offers : [{ establishmentId: product.establishmentId, value: product.minPrice }]) {
      if (o.value > 0) { g.storeSet.add(String(o.establishmentId)); if (o.value < g.minPrice) { g.minPrice = o.value; g.product = product; } }
    }
    g.score = Math.max(g.score, score);
    g.fuzzy = g.fuzzy && fuzzy;
  }
  // Os mesmos nomes vindos de outros cadastros (sem estar no pool) completam a contagem de lojas.
  if (groups.size) for (const p of products) {
    const g = groups.get(normalizeSearchText(p.name));
    if (!g) continue;
    for (const o of p.offers ?? []) if (o.value > 0) { g.storeSet.add(String(o.establishmentId)); if (o.value < g.minPrice) { g.minPrice = o.value; g.product = p; } }
  }
  const items = [...groups.values()]
    // Exatos: primeiro os que mais lojas vendem; parecidos: primeiro os mais parecidos.
    .sort((a, b) => Number(a.fuzzy) - Number(b.fuzzy)
      || (a.fuzzy ? b.score - a.score || b.storeSet.size - a.storeSet.size : b.storeSet.size - a.storeSet.size || b.score - a.score)
      || a.minPrice - b.minPrice)
    .slice(0, limit)
    .map(({ storeSet, score: _s, ...rest }) => ({ ...rest, stores: storeSet.size }));
  return { exact, items };
}
