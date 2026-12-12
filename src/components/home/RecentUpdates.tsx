import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Receipt, Store } from "lucide-react";
import type { Product, StoreRow } from "../../data/catalog";
import { readableName } from "../../lib/displayName";
import { StoreNameLink } from "../catalog/StoreNameLink";

const TIME_ZONE = "America/Rio_Branco";
const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const percent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" });
const integer = new Intl.NumberFormat("pt-BR");

type Change = { productId: string; name: string; value: number; previous?: number };
type UpdateGroup = {
  key: string;
  store: string;
  storeId: string | number;
  storeSlug?: string;
  day: string;
  capturedAt: string;
  total: number;
  changes: Change[];
};

const dayKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: TIME_ZONE });
const dayLabel = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric", timeZone: TIME_ZONE });

// Agrupa as ofertas por loja e dia de captura: cada grupo é uma "atualização" recebida.
export function buildRecentUpdates(products: Product[], stores: StoreRow[], limit = 4): UpdateGroup[] {
  const totals = new Map(stores.map(store => [String(store.id), store.products]));
  const groups = new Map<string, UpdateGroup>();

  for (const product of products) {
    const offers = product.offers?.length
      ? product.offers
      : [{
          establishmentId: product.establishmentId,
          establishment: product.establishment,
          value: product.minPrice,
          capturedAt: product.capturedAt,
          previousPrice: product.previousPrice,
        }];

    for (const offer of offers) {
      if (!Number.isFinite(Date.parse(offer.capturedAt)) || !offer.establishment) continue;
      const day = dayKey(offer.capturedAt);
      const key = `${offer.establishmentId}|${day}`;
      let group = groups.get(key);
      if (!group) {
        group = {
          key,
          store: offer.establishment,
          storeId: offer.establishmentId,
          storeSlug: (offer as { establishmentSlug?: string }).establishmentSlug,
          day,
          capturedAt: offer.capturedAt,
          total: totals.get(String(offer.establishmentId)) ?? 0,
          changes: [],
        };
        groups.set(key, group);
      }
      if (Date.parse(offer.capturedAt) > Date.parse(group.capturedAt)) group.capturedAt = offer.capturedAt;
      group.changes.push({
        productId: String(product.id),
        name: product.name,
        value: offer.value,
        previous: offer.previousPrice,
      });
    }
  }

  // Uma atualização por loja (a mais recente), para que uma rede com muitos
  // registros não ocupe todo o destaque.
  const latestByStore = new Map<string, UpdateGroup>();
  for (const group of groups.values()) {
    if (!changedOf(group).length) continue;
    const current = latestByStore.get(group.store);
    if (!current || group.day > current.day || (group.day === current.day && changedOf(group).length > changedOf(current).length)) {
      latestByStore.set(group.store, group);
    }
  }
  return [...latestByStore.values()]
    .sort((a, b) => b.day.localeCompare(a.day) || changedOf(b).length - changedOf(a).length)
    .slice(0, limit);
}

// Só conta como atualização o que mudou de preço; registros sem mudança não aparecem.
const changedOf = (group: UpdateGroup) =>
  group.changes.filter(change => change.previous !== undefined && change.previous !== change.value);

const plural = (n: number, one: string, many: string) => `${integer.format(n)} ${n === 1 ? one : many}`;

function Variation({ change }: { change: Change }) {
  const previous = change.previous ?? change.value;
  const delta = (change.value - previous) / previous;
  const up = delta > 0;
  return (
    <span className="ph-update__price">
      <b>{money.format(change.value)}</b>
      <small>
        <s>{money.format(previous)}</s>
        <span className={`ph-update__delta ${up ? "is-up" : "is-down"}`}>
          {up ? <ArrowUpRight aria-hidden="true" /> : <ArrowDownRight aria-hidden="true" />}
          <span className="sr-only">{up ? "subiu" : "baixou"} </span>{percent.format(delta).replace("-", "−")}
        </span>
      </small>
    </span>
  );
}

export function RecentUpdates({ products, stores }: { products: Product[]; stores: StoreRow[] }) {
  const groups = useMemo(() => buildRecentUpdates(products, stores), [products, stores]);
  if (!groups.length) return null;

  return (
    <section className="ph-section ph-wrap" aria-labelledby="ph-updates-title">
      <header className="ph-section__head">
        <div>
          <h2 id="ph-updates-title">Últimas atualizações</h2>
          <p>Preços que mudaram na última nota de cada loja.</p>
        </div>
      </header>
      <ul className="ph-updates">
        {groups.map(group => {
          const changed = changedOf(group);
          const shown = changed.slice(0, 3);
          const rest = changed.length - shown.length;
          return (
            <li key={group.key} className="ph-update">
              <header className="ph-update__head">
                <span className="ph-update__icon"><Store aria-hidden="true" /></span>
                <div className="ph-update__who">
                  <strong><StoreNameLink name={readableName(group.store)} slug={group.storeSlug} id={group.storeId} /></strong>
                  <small>
                    {plural(changed.length, "preço novo", "preços novos")}
                    {group.total ? ` de ${plural(group.total, "produto", "produtos")}` : ""}
                  </small>
                </div>
                <time dateTime={group.capturedAt}>{dayLabel(group.capturedAt)}</time>
              </header>
              <ul className="ph-update__items">
                {shown.map(change => (
                  <li key={change.productId}>
                    <span className="ph-update__name">{readableName(change.name)}</span>
                    <Variation change={change} />
                  </li>
                ))}
              </ul>
              {rest > 0 && <p className="ph-update__more">e mais {plural(rest, "produto", "produtos")} com preço novo</p>}
            </li>
          );
        })}
      </ul>
      <p className="ph-updates__note">Os outros produtos de cada loja mantêm o último preço registrado.</p>
    </section>
  );
}

export function ShareReceiptsBanner() {
  return (
    <section className="ph-wrap ph-notes-banner" aria-labelledby="ph-notes-title">
      <div className="ph-notes-banner__copy">
        <Receipt aria-hidden="true" />
        <div>
          <h2 id="ph-notes-title">Ajude a manter os preços de Feijó atualizados</h2>
          <p>Compartilhe as notas das suas compras. Cada nota ajuda outras pessoas a economizar.</p>
        </div>
      </div>
      <Link className="ph-btn ph-btn--primary" to="/colaborar">Enviar minhas notas <ArrowRight aria-hidden="true" /></Link>
    </section>
  );
}
