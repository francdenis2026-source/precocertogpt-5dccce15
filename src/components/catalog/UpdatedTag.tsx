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

const dateBr = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Rio_Branco" });

/**
 * Cadastro x atualização, com dados reais:
 * - `createdAt` = products.created_at (primeiro cadastro no catálogo);
 * - `updatedAt` = prices.captured_at mais recente na loja do melhor preço.
 * Atualização só é chamada de atualização quando veio depois do cadastro
 * (janela de 48h: preço coletado no ato do cadastro não é "atualização").
 */
export function catalogDateInfo(createdAt?: string | null, updatedAt?: string | null) {
  const created = createdAt && Number.isFinite(Date.parse(createdAt)) ? createdAt : undefined;
  const updated = updatedAt && Number.isFinite(Date.parse(updatedAt)) ? updatedAt : undefined;
  if (!created && !updated) return null;
  const wasUpdated = Boolean(created && updated && Date.parse(updated) - Date.parse(created) > 48 * 60 * 60 * 1000);
  if (wasUpdated) {
    return {
      kind: "updated" as const,
      short: `Atualizado em ${dateBr(updated!)}`,
      full: `Atualizado em ${dateBr(updated!)} · no catálogo desde ${dateBr(created!)}`,
    };
  }
  if (created) {
    return { kind: "created" as const, short: `Cadastrado em ${dateBr(created)}`, full: `Cadastrado em ${dateBr(created)}` };
  }
  return { kind: "updated" as const, short: `Atualizado em ${dateBr(updated!)}`, full: `Atualizado em ${dateBr(updated!)}` };
}

/** Selo discreto de cadastro/atualização junto ao melhor preço. */
export function CatalogDateTag({ createdAt, updatedAt, category, variant = "compact", className = "" }: {
  createdAt?: string | null;
  updatedAt?: string | null;
  category?: string | null;
  variant?: "compact" | "full";
  className?: string;
}) {
  const info = catalogDateInfo(createdAt, updatedAt);
  if (!info) return null;
  const freshness = updatedAt ? priceFreshness(updatedAt, category) : null;
  const state = freshness && freshness.days >= 0 ? freshness.state : "expired";
  return (
    <span className={`pc-upd pc-upd--${state} pc-catdate ${className}`.trim()} title={info.full}>
      <i aria-hidden="true" />{variant === "full" ? info.full : info.short}
    </span>
  );
}
