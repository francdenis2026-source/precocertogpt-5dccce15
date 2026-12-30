/**
 * Linhas brutas do catálogo público, com o mínimo de tráfego no Supabase.
 *
 * Antes, cada visita baixava as tabelas inteiras (~2,5 MB). A cota gratuita de
 * 5 GB/mês acabou em dezembro/2026 e o banco foi bloqueado, deixando o site sem
 * produtos. Agora:
 *
 *  1. a base vem de um arquivo estático servido pelo próprio site;
 *  2. o banco responde só o que mudou depois dela (tabela `catalog_changes`,
 *     ver db/sql/catalog_changes.sql);
 *  3. sem essa tabela, ou com mudanças demais, baixa as tabelas completas;
 *  4. se o banco não responder, a base continua valendo, marcada como `stale`.
 */
import { supabase } from "../lib/supabase";

export const SNAPSHOT_URL = "/catalogo/catalogo.json";

export type CatalogTable = "establishments" | "products" | "prices";
export type RawRow = { id: string } & Record<string, unknown>;
export type RawCatalog = Record<CatalogTable, RawRow[]> & {
  /** Última mudança já incorporada; `null` quando a base não tem controle de mudanças. */
  seq: number | null;
  /** Verdadeiro quando o banco não confirmou os dados. */
  stale: boolean;
};

export type SnapshotFile = {
  version: 1;
  seq: number | null;
  generatedAt: string;
  allPricesVisible?: boolean;
} & Record<CatalogTable, { columns: string[]; rows: unknown[][] }>;

const TABLES: CatalogTable[] = ["establishments", "products", "prices"];

export const CATALOG_COLUMNS: Record<CatalogTable, string> = {
  establishments: "id,name,slug,neighborhood,brand_color,kind,address,logo_url,city,opening_hours,storefront_image_url,whatsapp",
  products: "id,name,brand,category,size,unit,barcode,image_url,created_at",
  prices: "id,product_id,establishment_id,value,previous_value,captured_at,promo_label,promo_until,regular_value",
};

const PAGE_SIZE = 1000;
const IDS_PER_REQUEST = 100;
/** Acima disto, baixar as tabelas completas sai mais barato que buscar por id. */
const MAX_CHANGES = 1000;

const AUTOMATED_AGENT = /bot\b|crawl|spider|headless|lighthouse|slurp|facebookexternalhit/i;

/**
 * Robôs (buscadores, monitores) eram quase todas as visitas registradas. Para
 * eles a cópia estática basta, sem gastar a cota do banco.
 */
export function isAutomatedVisitor() {
  if (typeof navigator === "undefined") return false;
  return navigator.webdriver === true || AUTOMATED_AGENT.test(navigator.userAgent || "");
}

export function unpackSnapshot(file: SnapshotFile): RawCatalog {
  const unpack = (table: CatalogTable) => {
    const { columns, rows } = file[table];
    return rows.map(values => Object.fromEntries(columns.map((column, index) => [column, values[index]])) as RawRow);
  };
  return {
    establishments: unpack("establishments"),
    products: unpack("products"),
    prices: unpack("prices"),
    seq: typeof file.seq === "number" ? file.seq : null,
    stale: false,
  };
}

let snapshotRequest: Promise<SnapshotFile | null> | null = null;

function loadSnapshotFile() {
  snapshotRequest ??= (async () => {
    try {
      // "no-cache" revalida com o servidor: sem mudança, a resposta é vazia (304).
      const response = await fetch(SNAPSHOT_URL, { cache: "no-cache" });
      if (!response.ok) return null;
      const file = await response.json() as SnapshotFile;
      return file.version === 1 && TABLES.every(table => Array.isArray(file[table]?.rows)) ? file : null;
    } catch {
      return null;
    }
  })().then(file => {
    if (!file) snapshotRequest = null; // falha não fica memorizada
    return file;
  });
  return snapshotRequest;
}

/** Última configuração de visibilidade conhecida, para quando o banco não responde. */
export async function snapshotPricesVisible(): Promise<boolean | undefined> {
  return (await loadSnapshotFile())?.allPricesVisible;
}

async function fetchTable(table: CatalogTable): Promise<RawRow[]> {
  const page = (from: number, withCount = false) => supabase!
    .from(table)
    .select(CATALOG_COLUMNS[table], withCount ? { count: "exact" } : undefined)
    .order("id", { ascending: true })
    .range(from, from + PAGE_SIZE - 1);

  const first = await page(0, true);
  if (first.error) throw new Error(first.error.message);
  const total = first.count ?? first.data.length;
  const starts: number[] = [];
  for (let from = PAGE_SIZE; from < total; from += PAGE_SIZE) starts.push(from);
  const rest = await Promise.all(starts.map(from => page(from)));
  return [first, ...rest].flatMap(result => {
    if (result.error) throw new Error(result.error.message);
    return result.data as unknown as RawRow[];
  });
}

async function latestSeq(): Promise<number | null> {
  const { data, error } = await supabase!.from("catalog_changes").select("seq").order("seq", { ascending: false }).limit(1);
  return error ? null : Number(data[0]?.seq ?? 0);
}

async function fetchEverything(): Promise<RawCatalog> {
  // O marcador é lido antes das linhas: uma mudança no meio é reaplicada, nunca perdida.
  const seq = await latestSeq();
  const [establishments, products, prices] = await Promise.all(TABLES.map(fetchTable));
  return { establishments, products, prices, seq, stale: false };
}

type Change = { table_name: CatalogTable; row_id: string; seq: number };

/** Aplica só o que mudou; `null` quando é preciso baixar tudo. */
async function applyChanges(base: RawCatalog): Promise<RawCatalog | null> {
  if (base.seq === null) return null;
  const { data, error } = await supabase!
    .from("catalog_changes")
    .select("table_name,row_id,seq")
    .gt("seq", base.seq)
    .order("seq", { ascending: true })
    .limit(MAX_CHANGES);
  if (error) return null;
  const changes = data as Change[];
  if (changes.length >= MAX_CHANGES) return null;
  if (!changes.length) return { ...base, stale: false };

  const next: RawCatalog = { ...base, seq: Number(changes[changes.length - 1].seq), stale: false };
  await Promise.all(TABLES.map(async table => {
    const ids = changes.filter(change => change.table_name === table).map(change => change.row_id);
    if (!ids.length) return;
    const chunks: string[][] = [];
    for (let i = 0; i < ids.length; i += IDS_PER_REQUEST) chunks.push(ids.slice(i, i + IDS_PER_REQUEST));
    const results = await Promise.all(chunks.map(chunk => supabase!.from(table).select(CATALOG_COLUMNS[table]).in("id", chunk)));
    const fresh = results.flatMap(result => {
      if (result.error) throw new Error(result.error.message);
      return result.data as unknown as RawRow[];
    });
    // Id alterado que não voltou na consulta foi excluído no banco.
    const changed = new Set(ids);
    next[table] = [...base[table].filter(row => !changed.has(row.id)), ...fresh];
  }));
  return next;
}

let current: RawCatalog | null = null;

/** Estabelecimentos já carregados nesta visita, para não consultar o banco de novo. */
export function loadedEstablishments(): RawRow[] | null {
  return current?.establishments.length ? current.establishments : null;
}

const withTimeout = <T,>(request: Promise<T>, ms: number) => new Promise<T>((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("O banco demorou demais para responder.")), ms);
  request.then(resolve, reject).finally(() => clearTimeout(timer));
});

export async function loadRawCatalog(timeoutMs = 20_000): Promise<RawCatalog> {
  let base = current;
  if (!base) {
    const file = await loadSnapshotFile();
    base = file ? unpackSnapshot(file) : null;
  }
  if (base && isAutomatedVisitor()) return (current = base);

  try {
    if (!supabase) throw new Error("Supabase não configurado.");
    const known = base;
    current = await withTimeout((async () => (known && await applyChanges(known)) || fetchEverything())(), timeoutMs);
    return current;
  } catch (error) {
    if (!base) throw error;
    return (current = { ...base, stale: true });
  }
}
