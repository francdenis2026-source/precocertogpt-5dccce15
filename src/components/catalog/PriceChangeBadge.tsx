import { Equal, Tag, TrendingDown, TrendingUp } from "lucide-react";
import type { PricePromo } from "../../data/catalog";
import { priceChange, priceKept } from "../../lib/priceChange";
import type { StoreUpdate } from "../../lib/storeUpdates";
import "./PriceChange.css";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

const shortDate = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Rio_Branco" });

/** Selo de preço promocional com validade; tem prioridade sobre subiu/baixou. */
export function PromoBadge({ promo }: { promo: PricePromo }) {
  const until = shortDate.format(new Date(promo.until));
  const regular = promo.regularPrice ? ` · normal ${brl.format(promo.regularPrice)}` : "";
  return (
    <span
      title={`Preço promocional válido até ${until}${regular}`}
      style={{
        display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 7px",
        borderRadius: 999, fontSize: "0.75rem", fontWeight: 800, whiteSpace: "nowrap",
        background: "#111827", color: "#fde047",
      }}
    >
      <Tag aria-hidden="true" width={12} height={12} />
      {promo.label} até {until}{regular}
    </span>
  );
}

export function PriceChangeBadge({ current, previous, capturedAt, promo }: {
  current?: number; previous?: number; capturedAt?: string | null; promo?: PricePromo;
}) {
  const change = priceChange(current, previous, capturedAt);
  // Promoção e alteração aparecem juntas: todo produto que mudou de preço
  // precisa da indicação, mesmo quando também está em promoção.
  if (promo && !change) return <PromoBadge promo={promo} />;
  if (!change) return priceKept(current, previous, capturedAt) ? <PriceKeptBadge previous={previous!} /> : null;
  if (promo) return <span className="pc-badge-pair"><PromoBadge promo={promo} /><PriceChangeBadge current={current} previous={previous} capturedAt={capturedAt} /></span>;
  const up = change.dir === "up";
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span
      title={`Preço anterior: ${brl.format(previous!)}`}
      style={{
        display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 6px",
        borderRadius: 999, fontSize: "0.75rem", fontWeight: 800, whiteSpace: "nowrap",
        background: up ? "#fde8e8" : "#e3f6ea", color: up ? "#b42318" : "#146c3a",
      }}
    >
      <Icon aria-hidden="true" width={12} height={12} />
      {up ? "Subiu" : "Baixou"} {brl.format(change.diff)} ({change.pct}%)
    </span>
  );
}

/** Preço reconferido na última atualização e igual ao anterior. */
export function PriceKeptBadge({ previous }: { previous: number }) {
  return (
    <span className="pc-price-kept" title={`Mesmo valor da atualização anterior (${brl.format(previous)})`}>
      <Equal aria-hidden="true" width={12} height={12} />
      Preço mantido
    </span>
  );
}

/** Faixa no canto da foto do produto, para a alteração saltar aos olhos na grade. */
export function PriceChangeRibbon({ current, previous, capturedAt }: {
  current?: number; previous?: number; capturedAt?: string | null;
}) {
  const change = priceChange(current, previous, capturedAt);
  if (!change) {
    if (!priceKept(current, previous, capturedAt)) return null;
    return (
      <span className="pc-change-ribbon is-kept" title={`Mesmo valor da atualização anterior (${brl.format(previous!)})`}>
        <Equal aria-hidden="true" />
        <span className="pc-change-ribbon__text">Preço mantido</span>
      </span>
    );
  }
  const up = change.dir === "up";
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className={`pc-change-ribbon ${up ? "is-up" : "is-down"}`} title={`Preço anterior: ${brl.format(previous!)}`}>
      <Icon aria-hidden="true" />
      <span className="pc-change-ribbon__text">{up ? "Preço subiu" : "Preço baixou"}</span>
    </span>
  );
}

/** Selo de loja com preços atualizados recentemente. */
export function StoreUpdateBadge({ update, className = "" }: { update: StoreUpdate; className?: string }) {
  const date = shortDate.format(new Date(update.lastAt));
  const details = [
    update.changed ? (update.changed === 1 ? "1 alterado" : `${update.changed} alterados`) : "",
    update.kept ? (update.kept === 1 ? "1 mantido" : `${update.kept} mantidos`) : "",
  ].filter(Boolean).join(" · ");
  return (
    <span className={`pc-store-updated ${className}`.trim()}>
      <i className="pc-store-updated__dot" aria-hidden="true" />
      <b>Preços atualizados em {date}</b>
      {details && <small>{details}</small>}
    </span>
  );
}
