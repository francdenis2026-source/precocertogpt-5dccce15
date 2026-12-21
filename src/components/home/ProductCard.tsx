import { StoreNameLink } from "../catalog/StoreNameLink";
import { memo, useState } from "react";
import { CategoryPlaceholder } from "../catalog/CategoryPlaceholder";
import {
  ArrowUpRight,
  Clock3,
  Store,
  TrendingDown,
} from "lucide-react";
import { Link } from "react-router-dom";
import type { Product } from "../../data/catalog";
import { resolveProductImage } from "../../data/productImageResolver";
import { freshnessText, priceFreshness } from "../../lib/pricing";
import { ProductCardActions } from "../catalog/ProductCardActions";
import { PriceBadge } from "../catalog/PriceBadge";
import { PriceChangeBadge } from "../catalog/PriceChangeBadge";
import { priceChange } from "../../lib/priceChange";
import { CatalogDateTag, priceDateOf } from "../catalog/UpdatedTag";

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export const ProductCard = memo(function ProductCard({
  product,
}: {
  product: Product;
  featured?: boolean;
}) {
  const image = resolveProductImage(product);
  const [failedSource, setFailedSource] = useState("");
  const previous =
    product.previousPrice && product.previousPrice > product.minPrice
      ? product.previousPrice
      : product.avgPrice > product.minPrice
        ? product.avgPrice
        : undefined;
  const saving = previous ? previous - product.minPrice : 0;
  const storeCount = product.storeCount || 1;
  const priceDate = priceDateOf(product);
  const freshness = priceFreshness(priceDate, product.category);
  const freshnessLabel = freshnessText(freshness);
  const change = priceChange(product.minPrice, product.previousPrice, product.capturedAt);

  return (
    <Link
      className={`pcx-product${change ? ` has-price-${change.dir}` : ""}`}
      to={`/produto/${product.slug || product.id}`}
      aria-label={`Comparar preços de ${product.name}`}
    >
      <div className="pcx-product__image">
        <ProductCardActions product={product} className="pca-row--overlay" />
        {saving > 0 && (
          <span className="pcx-product__saving">
            <TrendingDown aria-hidden="true" /> Economize {brl.format(saving)}
          </span>
        )}
        {image && failedSource !== image ? (
          <img
            src={image}
            alt={product.name}
            width="220"
            height="220"
            loading="lazy"
            decoding="async"
            onError={() => setFailedSource(image)}
          />
        ) : (
          <span className="pcx-product__no-photo"><CategoryPlaceholder category={product.category} name={product.name} /></span>
        )}
      </div>

      <div className="pcx-product__body">
        <span className="pcx-product__category">
          {product.category || "Produto"}
        </span>
        <h3>{product.name}</h3>
        {product.size && product.size.trim() !== "-" && (
          <span className="pcx-product__meta">{product.size}</span>
        )}

        <div className="pcx-product__store">
          <Store aria-hidden="true" />
          <span>
            {product.establishment
              ? <StoreNameLink name={product.establishment} slug={product.establishmentSlug} id={product.establishmentId} />
              : `${storeCount} ${storeCount === 1 ? "loja" : "lojas"} para comparar`}
          </span>
        </div>

        <div className="pcx-prices">
          {storeCount > 1 ? <PriceBadge tone="soft" /> : <span>Preço</span>}
          <div>
            {previous && <del>{brl.format(previous)}</del>}
            <strong>{brl.format(product.minPrice)}</strong>
          </div>
        </div>
        <PriceChangeBadge current={product.minPrice} previous={product.previousPrice} capturedAt={product.capturedAt} promo={product.promo} />

        <div className="pcx-product__footer">
          <time dateTime={priceDate} title={freshnessLabel}>
            <Clock3 aria-hidden="true" /> <CatalogDateTag createdAt={product.createdAt} updatedAt={priceDate} category={product.category} />
          </time>
          <strong>
            Ver comparação <ArrowUpRight aria-hidden="true" />
          </strong>
        </div>
      </div>
    </Link>
  );
});
