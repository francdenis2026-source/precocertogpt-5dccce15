import type { Product } from "../../data/catalog";
import { priceFreshness } from "../../lib/pricing";
import "./UpdatedTag.css";

/** Data do preço que está sendo mostrado (o menor), não de outro cadastro. */
export function priceDateOf(product: Pick<Product, "minPrice" | "capturedAt" | "offers">) {
  const same = (product.offers ?? []).filter(o => o.value > 0 && Math.abs(o.value - product.minPrice) < 0.005 && o.capturedAt);
  const latest = same.sort((a, b) => b.capturedAt.localeCompare(a.capturedAt))[0];
  return latest?.capturedAt || product.capturedAt;
}

function relative(iso: string, days: number) {
  if (days === 0) return "hoje";
  if (days === 1) return "ontem";
  if (days <= 30) return `há ${days} dias`;
  const d = new Date(iso);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return `em ${d.toLocaleDateString("pt-BR", { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) }).replace(/\./g, "").replace(/ de /g, " ")}`;
}

/**
 * Selo discreto "● atualizado há 3 dias". A bolinha é verde quando o preço é
 * recente, âmbar quando está envelhecendo e cinza quando é antigo (a janela
 * depende da categoria: hortifruti envelhece mais rápido que mercearia).
 */
export function UpdatedTag({ iso, category, prefix = "atualizado", className = "" }: { iso?: string | null; category?: string | null; prefix?: string; className?: string }) {
  if (!iso) return null;
  const f = priceFreshness(iso, category);
  if (f.days < 0) return null;
  const full = new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  return <span className={`pc-upd pc-upd--${f.state} ${className}`.trim()} title={`Preço conferido em ${full}`}>
    <i aria-hidden="true" />{prefix} {relative(iso, f.days)}
  </span>;
}
