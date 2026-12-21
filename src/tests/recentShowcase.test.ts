import { describe, expect, it } from "vitest";
import type { Product } from "../data/catalog";
import { buildRecentShowcase } from "../data/featuredRotation";

const p = (name: string, capturedAt: string, extra: Partial<Product> = {}) =>
  ({ id: name, name, brand: "", size: "", minPrice: 10, capturedAt, ...extra }) as Product;

describe("buildRecentShowcase", () => {
  it("mostra primeiro os produtos atualizados ou cadastrados mais recentemente", () => {
    const list = buildRecentShowcase([
      p("antigo", "2026-10-01T12:00:00Z"),
      p("hoje mantido", "2026-12-21T15:00:00Z", { previousPrice: 10 }),
      p("hoje alterado", "2026-12-21T14:00:00Z", { previousPrice: 12 }),
      p("cadastro novo", "2026-11-01T12:00:00Z", { createdAt: "2026-12-20T12:00:00Z" }),
    ], 3);
    expect(list.map(item => item.name)).toEqual(["hoje alterado", "hoje mantido", "cadastro novo"]);
  });
});
