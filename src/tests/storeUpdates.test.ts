import { describe, expect, it } from "vitest";
import type { Product } from "../data/catalog";
import { buildStoreUpdates, isRecentUpdate } from "../lib/storeUpdates";

const now = new Date().toISOString();
const old = "2020-01-01T12:00:00Z";
const product = (id: string, offers: Array<{ store: string; value: number; previous?: number; at: string }>) => ({
  id, name: id, establishmentId: offers[0].store, minPrice: offers[0].value, capturedAt: offers[0].at,
  offers: offers.map(o => ({ establishmentId: o.store, establishmentSlug: o.store, establishment: o.store, neighborhood: "", storeColor: "", value: o.value, previousPrice: o.previous, capturedAt: o.at })),
}) as unknown as Product;

describe("buildStoreUpdates", () => {
  it("conta preços alterados recentes por loja", () => {
    const updates = buildStoreUpdates([
      product("a", [{ store: "v", value: 10, previous: 12, at: now }, { store: "x", value: 11, previous: 9, at: old }]),
      product("b", [{ store: "v", value: 5, previous: 4, at: now }]),
      product("c", [{ store: "v", value: 7, previous: 7, at: now }]),
    ]);
    expect(updates.get("v")).toMatchObject({ changed: 2, up: 1, down: 1, kept: 1, lastAt: now });
    expect(updates.get("x")).toMatchObject({ changed: 0 });
    expect(isRecentUpdate(updates.get("v"))).toBe(true);
    expect(isRecentUpdate(updates.get("x"))).toBe(false);
  });
});
