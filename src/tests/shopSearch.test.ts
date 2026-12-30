import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Product, StoreRow } from "../data/catalog";
import { unpackSnapshot, type SnapshotFile } from "../data/catalogSnapshot";
import { correctQuery, queryTokens, searchStores, searchText, shopSearch } from "../lib/shopSearch";

let id = 0;
const make = (name: string, minPrice: number, extra: Partial<Product> = {}) => ({
  id: ++id, slug: `p-${id}`, name, brand: "", category: "mercearia", size: "", unit: "un",
  minPrice, avgPrice: minPrice, maxPrice: minPrice, storeCount: 1, establishmentId: 1, establishmentSlug: "loja",
  establishment: "Loja", neighborhood: "Centro", storeColor: "#000", capturedAt: "2026-12-30T12:00:00Z", ...extra,
}) as Product;

const products = [
  make("Sabonete Nivea Lavanda e Óleos 85g", 2.99, { category: "higiene", brand: "Nivea" }),
  make("Sardinha 88 com Óleo 125g", 5.99),
  make("Óleo de Soja Soya 900ml", 8.99, { brand: "Soya" }),
  make("Óleo de Soja Coamo 900ml", 8.25, { brand: "Coamo" }),
  make("Arroz Miragina Branco 5kg", 21.99, { brand: "Miragina" }),
  make("Arroz Branco Bernardo 1kg", 4.75, { brand: "Bernardo" }),
  make("Refrigerante Coca-Cola Pet 2L", 12, { brand: "Coca-Cola", category: "bebidas" }),
  make("Coca-Cola Lata 350ml", 5, { brand: "Coca-Cola", category: "bebidas" }),
  make("Salgadinho Torcida 70g", 3),
  make("Sal Moído Veneza 1kg", 1.55),
  make("Bolacha Miragina 330g", 5),
];
const names = (query: string) => shopSearch(products, query).items.map(product => product.name);

describe("Busca do site", () => {
  it("traz primeiro o produto procurado e depois os que só citam o termo", () => {
    const result = shopSearch(products, "oleo");
    expect(result.exact).toBe(2);
    expect(result.items.map(product => product.minPrice)).toEqual([8.25, 8.99, 2.99, 5.99]);
  });

  it("entende a medida escrita de formas diferentes", () => {
    expect(searchText("2 litros")).toBe("2l");
    expect(queryTokens("arroz de 5 quilos")).toEqual(["arroz", "5kg"]);
    expect(names("coca cola 2 litros")).toEqual(["Refrigerante Coca-Cola Pet 2L"]);
    expect(names("arroz 5 kg")).toEqual(["Arroz Miragina Branco 5kg"]);
  });

  it("corrige erro de digitação e avisa qual termo usou", () => {
    expect(correctQuery(products, "aroz")).toBe("arroz");
    const result = shopSearch(products, "aroz");
    expect(result.corrected).toBe("arroz");
    expect(result.items).toHaveLength(2);
    expect(shopSearch(products, "arroz").corrected).toBeNull();
  });

  it("não confunde pedaços de palavras", () => {
    expect(names("sal")).toEqual(["Sal Moído Veneza 1kg"]);
    expect(names("cha")).toEqual([]);
    expect(names("xyzxyz")).toEqual([]);
  });

  it("acha a seção pelo nome da categoria e a loja pelo nome", () => {
    expect(names("higiene")).toEqual(["Sabonete Nivea Lavanda e Óleos 85g"]);
    const stores = [{ id: 1, slug: "v", name: "COMERCIAL VANDERLEY", products: 476 }, { id: 2, slug: "c", name: "Comercial Central", products: 353 }] as StoreRow[];
    expect(searchStores(stores, "vanderlei")).toEqual([]);
    expect(searchStores(stores, "vander").map(store => store.slug)).toEqual(["v"]);
    expect(searchStores(stores, "comercial").map(store => store.slug)).toEqual(["v", "c"]);
  });

  it("acha o básico da feira no catálogo publicado", () => {
    const raw = unpackSnapshot(JSON.parse(readFileSync("public/catalogo/catalogo.json", "utf8")) as SnapshotFile);
    const catalog = raw.products.map(row => make(String(row.name), 1, { id: row.id, brand: String(row.brand ?? ""), category: String(row.category ?? ""), size: String(row.size ?? ""), unit: String(row.unit ?? "") }));
    for (const query of ["arroz", "arros", "feijao", "café", "leite em po", "oleo", "acucar", "coca cola 2 litros", "papel higienico", "detergente ype", "shampo", "ovo", "mussarela", "sabao em po", "carne", "fralda", "macarao", "margarina"]) {
      expect(shopSearch(catalog, query).items.length, query).toBeGreaterThan(0);
    }
  });
});
