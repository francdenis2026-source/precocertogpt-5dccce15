// Nomes vindos das notas fiscais chegam em MAIÚSCULAS; deixa no mesmo padrão dos demais.
const SMALL = new Set(["de", "da", "do", "das", "dos", "e", "com", "em", "para", "por"]);
const KEEP = new Set(["ltda", "me", "epp", "f.m."]);

export function readableName(text?: string | null): string {
  if (!text) return "";
  const letters = text.replace(/[^A-Za-zÀ-ÿ]/g, "");
  if (letters.length < 4 || letters !== letters.toUpperCase()) return text;
  return text.toLowerCase().split(/(\s+)/).map((word, i) => {
    if (/^\s+$/.test(word)) return word;
    if (/^\d/.test(word)) return word;
    if (KEEP.has(word)) return word.toUpperCase();
    if (i > 0 && SMALL.has(word)) return word;
    return word.charAt(0).toUpperCase() + word.slice(1);
  }).join("");
}
