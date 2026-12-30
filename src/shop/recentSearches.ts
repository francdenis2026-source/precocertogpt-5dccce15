const KEY = "pc:recent-searches";

export function readRecentSearches(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(saved) ? saved.filter((item): item is string => typeof item === "string").slice(0, 5) : [];
  } catch { return []; }
}

export function saveRecentSearch(term: string) {
  const text = term.trim();
  if (text.length < 2) return;
  const key = text.toLocaleLowerCase("pt-BR");
  try {
    localStorage.setItem(KEY, JSON.stringify([text, ...readRecentSearches().filter(item => item.toLocaleLowerCase("pt-BR") !== key)].slice(0, 5)));
  } catch { /* sem armazenamento: a busca segue funcionando */ }
}

export function clearRecentSearches() {
  try { localStorage.removeItem(KEY); } catch { /* ignora */ }
}
