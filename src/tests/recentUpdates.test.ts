import { describe, expect, it } from "vitest";
import { buildRecentUpdates } from "../components/home/RecentUpdates";
import type { Product, StoreRow } from "../data/catalog";

const store: StoreRow = {
  id: "loja-1",
  slug: "comercial-vanderley",
  name: "COMERCIAL VANDERLEY",
  neighborhood: "Centro",
  color: "#0b6e4f",
  products: 407,
};

function product(
  id: string,
  name: string,
  value: number,
  capturedAt: string,
  previousPrice?: number,
): Product {
  return {
    id,
    slug: id,
    name,
    brand: "-",
    category: "mercearia",
    size: "-",
    unit: "un",
    minPrice: value,
    avgPrice: value,
    maxPrice: value,
    storeCount: 1,
    establishmentId: store.id,
    establishmentSlug: store.slug,
    establishment: store.name,
    neighborhood: store.neighborhood,
    storeColor: store.color,
    capturedAt,
    previousPrice,
    offers: [{
      establishmentId: store.id,
      establishmentSlug: store.slug,
      establishment: store.name,
      neighborhood: store.neighborhood,
      storeColor: store.color,
      value,
      capturedAt,
      previousPrice,
    }],
  };
}

describe("buildRecentUpdates", () => {
  it("mostra a nota mais recente mesmo só com preços novos na loja, sem preço anterior", () => {
    const groups = buildRecentUpdates([
      // Nota antiga com variação de preço.
      product("arroz", "Arroz 1kg", 6, "2026-12-05T18:00:00Z", 6.5),
      // Nota de hoje: produtos novos na loja, sem previousPrice.
      product("mortadela", "Mortadela Defumada Seara Disfri (Kg)", 44.99, "2026-12-19T17:17:30Z"),
      product("biti", "Refrigerante Biti Cola Zero PET 2L", 5, "2026-12-19T17:17:30Z"),
    ], [store]);

    expect(groups).toHaveLength(1);
    expect(groups[0].day).toBe("2026-12-19");
    expect(groups[0].changes).toHaveLength(2);
  });

  it("mostra preço reconferido sem mudança de valor", () => {
    const groups = buildRecentUpdates([
      product("frango", "Frango Sabbor (Kg)", 14.99, "2026-12-19T17:17:30Z", 14.99),
    ], [store]);

    expect(groups).toHaveLength(1);
    expect(groups[0].changes[0].value).toBe(14.99);
  });
});
