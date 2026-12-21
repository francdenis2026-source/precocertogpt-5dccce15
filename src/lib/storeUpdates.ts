import type { Product, ProductOffer } from "../data/catalog";
import { priceChange, priceKept, RECENT_DAYS } from "./priceChange";

/** Resumo da atualização de preços mais recente de uma loja. */
export type StoreUpdate = {
  /** Captura de preço mais recente da loja (ISO). */
  lastAt: string;
  /** Produtos com preço alterado (subiu ou baixou) nos últimos RECENT_DAYS dias. */
  changed: number;
  up: number;
  down: number;
  /** Preços reconferidos recentemente com o mesmo valor anterior. */
  kept: number;
};

type OfferLike = Pick<ProductOffer, "establishmentId" | "value" | "capturedAt" | "previousPrice">;

const offersOf = (product: Product): OfferLike[] =>
  product.offers?.length
    ? product.offers
    : [{ establishmentId: product.establishmentId, value: product.minPrice, capturedAt: product.capturedAt, previousPrice: product.previousPrice }];

/** Agrupa por loja a última captura e quantos preços mudaram recentemente. */
export function buildStoreUpdates(products: Product[]): Map<string, StoreUpdate> {
  const byStore = new Map<string, StoreUpdate>();
  for (const product of products) {
    for (const offer of offersOf(product)) {
      if (!Number.isFinite(Date.parse(offer.capturedAt))) continue;
      const key = String(offer.establishmentId);
      let entry = byStore.get(key);
      if (!entry) {
        entry = { lastAt: offer.capturedAt, changed: 0, up: 0, down: 0, kept: 0 };
        byStore.set(key, entry);
      }
      if (Date.parse(offer.capturedAt) > Date.parse(entry.lastAt)) entry.lastAt = offer.capturedAt;
      const change = priceChange(offer.value, offer.previousPrice, offer.capturedAt);
      if (change) {
        entry.changed += 1;
        entry[change.dir] += 1;
      } else if (priceKept(offer.value, offer.previousPrice, offer.capturedAt)) {
        entry.kept += 1;
      }
    }
  }
  return byStore;
}

/** A loja recebeu preços nos últimos RECENT_DAYS dias. */
export function isRecentUpdate(update: StoreUpdate | undefined, now = Date.now()): update is StoreUpdate {
  if (!update) return false;
  const at = Date.parse(update.lastAt);
  return Number.isFinite(at) && now - at <= RECENT_DAYS * 864e5;
}
