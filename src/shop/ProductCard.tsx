import { Check, Heart, LoaderCircle, Lock, Plus, ShoppingCart, Store, TrendingDown, TrendingUp } from "lucide-react";
import { type MouseEvent, useState } from "react";
import { Link } from "react-router-dom";
import { PromoBadge } from "../components/catalog/PriceChangeBadge";
import { StoreNameLink } from "../components/catalog/StoreNameLink";
import { priceDateOf } from "../components/catalog/UpdatedTag";
import type { Product } from "../data/catalog";
import { useFavorites } from "../features/favorites/FavoritesProvider";
import { addToBasketWithAuthGuard } from "../lib/basket";
import { readableName } from "../lib/displayName";
import { useProductOnlineSales } from "../lib/onlineSalesAvailability";
import { priceChange } from "../lib/priceChange";
import { ProductPhoto } from "./ProductPhoto";
import "./shop.css";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const shortDate = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Rio_Branco" });

/** Tamanho só quando diz algo novo: "un", "—" ou o que já está no nome não ajudam. */
const usefulSize = (size: string | undefined, name: string) => {
  const text = (size || "").trim();
  const plain = (value: string) => value.toLocaleLowerCase("pt-BR").replace(/\s+/g, "");
  return /\d/.test(text) && !plain(name).includes(plain(text)) ? text : "";
};

/** Cartão único de produto do site. `lockedTo` esconde o preço do visitante. */
export function ProductCard({ product, onOpen, lockedTo, eager, atStore }: {
  product: Product;
  /** Abre a comparação na própria página em vez de ir para a página do produto. */
  onOpen?: (product: Product, trigger: HTMLElement) => void;
  lockedTo?: string;
  eager?: boolean;
  /** Dentro do catálogo de uma loja: o preço é o dela, então não repete a loja. */
  atStore?: string | number;
}) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const favorite = isFavorite(product.id);
  const [basket, setBasket] = useState<"idle" | "busy" | "added">("idle");
  const { canBuyOnline, merchantId } = useProductOnlineSales(product.id, product.establishmentId, product.establishmentSlug);

  const name = readableName(product.name);
  const size = usefulSize(product.size, name);
  const change = priceChange(product.minPrice, product.previousPrice, product.capturedAt);
  const saving = Math.max(0, product.maxPrice - product.minPrice);
  const stores = product.storeCount || product.offers?.length || 1;
  const date = priceDateOf(product);

  const href = `/produto/${product.slug || product.id}${atStore === undefined ? "" : `?oferta=${encodeURIComponent(String(atStore))}`}`;

  const open = (event: MouseEvent<HTMLAnchorElement>) => {
    // Nova aba (ctrl/cmd/botão do meio) continua funcionando como link comum.
    if (!onOpen || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    onOpen(product, event.currentTarget);
  };

  const add = async () => {
    if (basket === "busy") return;
    setBasket("busy");
    const result = await addToBasketWithAuthGuard(product.id);
    if (result === "auth-required") { setBasket("idle"); return; }
    setBasket("added");
    window.setTimeout(() => setBasket("idle"), 1800);
  };

  return (
    <article className={`pcs-card${lockedTo ? " is-locked" : ""}`}>
      <div className="pcs-card__media">
        <ProductPhoto product={product} eager={eager} />
        {!lockedTo && change && (
          <span className={`pcs-card__change is-${change.dir}`} title={`Preço anterior: ${brl.format(product.previousPrice!)}`}>
            {change.dir === "down" ? <TrendingDown aria-hidden="true" /> : <TrendingUp aria-hidden="true" />}
            {change.dir === "down" ? "Baixou" : "Subiu"}{change.pct > 0 ? ` ${change.pct}%` : ""}
          </span>
        )}
        {!lockedTo && <>
          <button type="button" className={`pcs-card__fav${favorite ? " is-on" : ""}`} aria-pressed={favorite}
            aria-label={favorite ? `Remover ${name} dos favoritos` : `Favoritar ${name}`} onClick={() => void toggleFavorite(product.id)}>
            <Heart aria-hidden="true" fill={favorite ? "currentColor" : "none"} />
          </button>
          <button type="button" className={`pcs-card__add${basket === "added" ? " is-on" : ""}`} disabled={basket === "busy"}
            aria-label={basket === "added" ? `${name} está na cesta` : `Adicionar ${name} à cesta`} onClick={() => void add()}>
            {basket === "busy" ? <LoaderCircle className="pcs-spin" aria-hidden="true" /> : basket === "added" ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
          </button>
        </>}
      </div>
      <div className="pcs-card__body">
        {lockedTo
          ? <span className="pcs-card__locked"><Lock aria-hidden="true" /> Entrar para ver o preço</span>
          : <strong className="pcs-card__price">{brl.format(product.minPrice)}</strong>}
        {!lockedTo && atStore === undefined && saving >= 0.1 && stores > 1 && <span className="pcs-card__saving">até {brl.format(saving)} mais barato</span>}
        {!lockedTo && product.promo && <PromoBadge promo={product.promo} />}
        <h3 className="pcs-card__name">
          <Link to={lockedTo ?? href} onClick={lockedTo ? undefined : open} aria-haspopup={onOpen && !lockedTo ? "dialog" : undefined}>{name}</Link>
        </h3>
        {size && <span className="pcs-card__size">{size}</span>}
        {atStore === undefined && <span className="pcs-card__store">
          <Store aria-hidden="true" />
          <span><StoreNameLink name={readableName(product.establishment) || "Comércio local"} slug={product.establishmentSlug} id={product.establishmentId} /></span>
        </span>}
        <span className="pcs-card__meta">
          {atStore !== undefined ? <span>Atualizado</span> : stores > 1 ? <span>Em {stores} lojas</span> : <span>Em 1 loja</span>}
          {date && Number.isFinite(Date.parse(date)) && <time dateTime={date}>{shortDate.format(new Date(date))}</time>}
        </span>
        {!lockedTo && canBuyOnline && merchantId && <Link className="pcs-card__buy" to={`/loja/${merchantId}`}><ShoppingCart aria-hidden="true" /> Comprar online</Link>}
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return <div className="pcs-card pcs-card--loading" aria-hidden="true"><span className="pcs-photo" /><i /><i /><i /></div>;
}
