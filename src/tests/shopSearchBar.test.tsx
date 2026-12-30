// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, useLocation } from "react-router-dom";
import type { CatalogPayload, Product } from "../data/catalog";

const product = (id: string, name: string, minPrice: number): Product => ({
  id, slug: id, name, brand: "", category: "mercearia", size: "", unit: "un", minPrice, maxPrice: minPrice,
  storeCount: 1, establishment: "Comercial Vanderley", establishmentId: "v", neighborhood: "Centro", capturedAt: "2026-12-30T12:00:00Z",
} as unknown as Product);
const catalog = {
  products: [product("sabonete", "Sabonete com óleo de coco", 2), product("oleo", "Óleo de soja Soya 900ml", 8.25), product("arroz", "Arroz Branco 5kg", 25)],
  stores: [{ id: "v", slug: "comercial-vanderley", name: "COMERCIAL VANDERLEY", products: 476, neighborhood: "Centro" }],
} as unknown as CatalogPayload;

vi.mock("../data/sectorCatalog", () => ({ getCachedSectorCatalog: () => catalog, fetchSectorCatalog: () => Promise.resolve(catalog) }));
vi.mock("../shop/useIsGuest", () => ({ useIsGuest: () => false }));
const { SearchBar } = await import("../shop/SearchBar");

function Where() { const { pathname, search } = useLocation(); return <output data-testid="where">{decodeURIComponent(pathname + search)}</output>; }
const mount = (at = "/") => {
  render(<MemoryRouter initialEntries={[at]}><SearchBar /><Where /></MemoryRouter>);
  return screen.getByRole("combobox") as HTMLInputElement;
};
const where = () => screen.getByTestId("where").textContent;

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("barra de pesquisa", () => {
  it("sugere primeiro o produto procurado, com preço, e abre o produto pelo teclado", () => {
    const input = mount();
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "oleo" } });
    const options = screen.getAllByRole("option");
    expect(options[0].textContent).toContain("Óleo de soja Soya 900ml");
    expect(options[0].textContent).toContain("8,25");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input.getAttribute("aria-activedescendant")).toBe(options[0].id);
    fireEvent.submit(screen.getByRole("search"));
    expect(where()).toBe("/produto/oleo");
  });

  it("Enter abre os resultados, guarda a busca recente e Escape fecha a lista", () => {
    const input = mount();
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "arroz" } });
    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    fireEvent.submit(screen.getByRole("search"));
    expect(where()).toBe("/buscar?q=arroz");
    expect(input.value).toBe("arroz");
    expect(localStorage.getItem("pc:recent-searches")).toContain("arroz");
  });

  it("encontra a loja pelo nome e fecha ao tocar fora", () => {
    const input = mount();
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "vanderley" } });
    expect(screen.getByRole("option", { name: /Vanderley/i }).getAttribute("href")).toBe("/estabelecimento/comercial-vanderley");
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("na página de resultados, digitar muda a busca e mantém os filtros", async () => {
    const input = mount("/buscar?q=arroz&categoria=Mercearia");
    expect(input.value).toBe("arroz");
    fireEvent.change(input, { target: { value: "oleo" } });
    await waitFor(() => expect(where()).toBe("/buscar?q=oleo&categoria=Mercearia"));
    expect(input.value).toBe("oleo");
    fireEvent.change(input, { target: { value: "" } });
    await waitFor(() => expect(where()).toBe("/buscar?categoria=Mercearia"));
  });
});
