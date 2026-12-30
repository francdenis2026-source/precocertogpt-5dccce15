// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown> & { id?: string };
const db = vi.hoisted(() => ({ tables: {} as Record<string, Row[] | undefined>, blocked: false, calls: [] as string[] }));

// Imita o suficiente do cliente: filtros gt/in, ordem, intervalo e limite.
vi.mock("../lib/supabase", () => ({
  supabase: {
    from(table: string) {
      let rows = db.tables[table];
      let mode = "all";
      const total = rows?.length ?? 0;
      const query = {
        select: () => query,
        order: (column: string, { ascending }: { ascending: boolean }) => {
          rows = rows && [...rows].sort((a, b) => (a[column]! > b[column]! ? 1 : -1) * (ascending ? 1 : -1));
          return query;
        },
        range: (from: number, to: number) => { rows = rows?.slice(from, to + 1); return query; },
        limit: (n: number) => { rows = rows?.slice(0, n); return query; },
        gt: (column: string, value: number) => { mode = "gt"; rows = rows?.filter(row => Number(row[column]) > value); return query; },
        in: (column: string, ids: string[]) => { mode = "in"; rows = rows?.filter(row => ids.includes(String(row[column]))); return query; },
        then: (resolve: (value: unknown) => void) => {
          db.calls.push(`${table}:${mode}`);
          resolve(db.blocked || !rows ? { data: null, count: null, error: { message: "exceed_egress_quota" } } : { data: rows, count: total, error: null });
        },
      };
      return query;
    },
  },
}));

const price = (id: string, value: number) => ({ id, product_id: "p1", establishment_id: "e1", value });
const file = (seq: number | null) => ({
  version: 1, seq, generatedAt: "2026-12-30T17:00:00Z", allPricesVisible: true,
  establishments: { columns: ["id", "name"], rows: [["e1", "Loja"]] },
  products: { columns: ["id", "name"], rows: [["p1", "Arroz"]] },
  prices: { columns: ["id", "product_id", "establishment_id", "value"], rows: [["a", "p1", "e1", 5], ["b", "p1", "e1", 6]] },
});
const serve = (body: unknown) => vi.stubGlobal("fetch", vi.fn(async () => body ? { ok: true, json: async () => body } : { ok: false }));
const setAgent = (value: string) => Object.defineProperty(navigator, "userAgent", { value, configurable: true });
const load = async () => (await import("../data/catalogSnapshot")).loadRawCatalog();
const values = (rows: Row[]) => rows.map(row => [row.id, row.value]).sort();

beforeEach(() => {
  vi.resetModules();
  setAgent("Mozilla/5.0 (iPhone) Safari/604.1");
  db.blocked = false;
  db.calls = [];
  db.tables = {
    establishments: [{ id: "e1", name: "Loja" }],
    products: [{ id: "p1", name: "Arroz" }],
    prices: [price("a", 5), price("b", 6)],
    catalog_changes: [],
  };
});

describe("Catálogo a partir da cópia estática", () => {
  it("não baixa nenhuma tabela quando nada mudou", async () => {
    serve(file(10));
    const raw = await load();
    expect(raw.stale).toBe(false);
    expect(values(raw.prices)).toEqual([["a", 5], ["b", 6]]);
    expect(db.calls).toEqual(["catalog_changes:gt"]);
  });

  it("busca só preços novos, corrigidos e excluídos", async () => {
    serve(file(10));
    db.tables.prices = [price("a", 4.5), price("c", 7)]; // a corrigido, b excluído, c novo
    db.tables.catalog_changes = ["a", "b", "c"].map((id, index) => ({ table_name: "prices", row_id: id, seq: 11 + index }));
    const raw = await load();
    expect(values(raw.prices)).toEqual([["a", 4.5], ["c", 7]]);
    expect(raw.seq).toBe(13);
    expect(db.calls).toEqual(["catalog_changes:gt", "prices:in"]);
  });

  it("mostra a cópia, marcada como desatualizada, com o banco bloqueado", async () => {
    serve(file(10));
    db.blocked = true;
    const raw = await load();
    expect(raw.stale).toBe(true);
    expect(raw.prices).toHaveLength(2);
  });

  it("baixa as tabelas completas sem controle de mudanças no banco", async () => {
    serve(file(null));
    db.tables.catalog_changes = undefined;
    db.tables.prices = [price("a", 9)];
    const raw = await load();
    expect(values(raw.prices)).toEqual([["a", 9]]);
    expect(raw).toMatchObject({ seq: null, stale: false });
  });

  it("baixa tudo quando a cópia não existe e falha se o banco também falhar", async () => {
    serve(null);
    expect((await load()).prices).toHaveLength(2);
    vi.resetModules();
    db.blocked = true;
    await expect(load()).rejects.toThrow("exceed_egress_quota");
  });

  it("atende robôs sem consultar o banco", async () => {
    serve(file(null));
    setAgent("Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)");
    expect((await load()).prices).toHaveLength(2);
    expect(db.calls).toEqual([]);
  });
});
