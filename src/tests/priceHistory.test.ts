import { describe, expect, it } from "vitest";
import { buildPriceHistory } from "../data/remoteCatalog";

describe("buildPriceHistory", () => {
  const stores = new Map([["a", { id: "a", name: "Loja A" }], ["b", { id: "b", name: "Loja B" }]]) as never;
  const row = (store: string, value: number, at: string, previous: number | null = null) =>
    ({ product_id: "p", establishment_id: store, value, previous_value: previous, captured_at: at });

  it("separa por loja, ordena e inclui o preço anterior da primeira coleta", () => {
    const points = buildPriceHistory([
      row("a", 12, "2026-12-19T10:00:00Z", 11),
      row("a", 10, "2026-11-03T10:00:00Z", 9.5),
      row("b", 20, "2026-11-03T10:00:00Z", 20),
    ], stores);
    const a = points.filter(point => point.establishmentId === "a");
    expect(a.map(point => [point.value, Boolean(point.previous)])).toEqual([[9.5, true], [10, false], [12, false]]);
    const b = points.filter(point => point.establishmentId === "b");
    expect(b).toHaveLength(1);
    expect(b[0].establishment).toBe("Loja B");
  });
});
