import { describe, expect, it } from "vitest";
import { catalogDateInfo } from "../components/catalog/UpdatedTag";

describe("catalogDateInfo — cadastro x atualização", () => {
  it("preço coletado no ato do cadastro é cadastro, não atualização", () => {
    const info = catalogDateInfo("2026-12-05T14:00:00Z", "2026-12-05T15:30:00Z");
    expect(info?.kind).toBe("created");
    expect(info?.short).toMatch(/^Cadastrado em /);
  });

  it("atualização posterior mostra atualizado e desde quando está no catálogo", () => {
    const info = catalogDateInfo("2026-07-22T14:00:00Z", "2026-12-12T16:35:00Z");
    expect(info?.kind).toBe("updated");
    expect(info?.full).toMatch(/^Atualizado em .* · no catálogo desde /);
  });

  it("sem created_at, usa só a atualização; sem nenhuma data, nada", () => {
    expect(catalogDateInfo(undefined, "2026-12-12T16:35:00Z")?.kind).toBe("updated");
    expect(catalogDateInfo("2026-12-12T16:35:00Z", undefined)?.kind).toBe("created");
    expect(catalogDateInfo(undefined, undefined)).toBeNull();
    expect(catalogDateInfo("lixo", "lixo")).toBeNull();
  });
});
