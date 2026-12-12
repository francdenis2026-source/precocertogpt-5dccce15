const LABELS: Record<string, string> = {
  limpeza: "Limpeza",
  higiene: "Higiene",
  mercearia: "Mercearia",
  laticinios: "Laticínios",
  cabelo: "Cabelo",
  condimentos: "Condimentos",
  biscoitos: "Biscoitos",
  "bebidas em po": "Bebidas em pó",
  bebidas: "Bebidas",
  outros: "Outros",
};

export function formatCategoryLabel(value: string | null | undefined): string {
  const raw = (value ?? "").trim().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  if (!raw) return "";
  const key = raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
  if (LABELS[key]) return LABELS[key];
  return raw
    .split(" ")
    .map(word => word.charAt(0).toLocaleUpperCase("pt-BR") + word.slice(1))
    .join(" ");
}

/** Chave canônica de categoria: ignora caixa, acento, espaços e separadores.
 *  O banco guarda variantes ("higiene", "Higiene", "higiene-pessoal"...) que
 *  viravam itens duplicados nos filtros ("Higiene" duas vezes). */
export function categoryKey(value: string | null | undefined): string {
  return (value ?? "")
    .trim()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

/** Lista de categorias sem duplicatas, já com o rótulo de exibição. */
export function dedupeCategories(values: Iterable<string | null | undefined>): string[] {
  const byKey = new Map<string, string>();
  for (const value of values) {
    const key = categoryKey(value);
    if (key && !byKey.has(key)) byKey.set(key, formatCategoryLabel(value));
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, "pt-BR"));
}
