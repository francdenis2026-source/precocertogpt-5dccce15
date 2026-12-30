// Atualiza public/catalogo/catalogo.json, a cópia estática do catálogo que o
// site carrega em vez de baixar as tabelas do Supabase a cada visita (ver
// src/data/catalogSnapshot.ts). Roda antes de cada build. Se o banco não
// responder, mantém a cópia já versionada e o build segue normalmente.

import { mkdir, rename, writeFile } from "node:fs/promises";

const TARGET = "public/catalogo/catalogo.json";
const PAGE = 1000;
const URL_BASE = process.env.VITE_SUPABASE_URL || "https://kqueiohjadwzxafdrrxk.supabase.co";
const KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || "sb_publishable_7EXe8ySDhRTgYHQfWv-nag_tNOserrG";

// Mesmas colunas de CATALOG_COLUMNS em src/data/catalogSnapshot.ts.
const COLUMNS = {
  establishments: "id,name,slug,neighborhood,brand_color,kind,address,logo_url,city,opening_hours,storefront_image_url,whatsapp",
  products: "id,name,brand,category,size,unit,barcode,image_url,created_at",
  prices: "id,product_id,establishment_id,value,previous_value,captured_at,promo_label,promo_until,regular_value",
};

async function request(path) {
  const response = await fetch(new URL(`/rest/v1/${path}`, URL_BASE), {
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw Object.assign(new Error(`${path.split("?")[0]}: HTTP ${response.status}`), { status: response.status });
  return response.json();
}

async function table(name) {
  const columns = COLUMNS[name].split(",");
  const rows = [];
  for (let offset = 0; ; offset += PAGE) {
    const page = await request(`${name}?select=${COLUMNS[name]}&order=id.asc&limit=${PAGE}&offset=${offset}`);
    rows.push(...page.map(row => columns.map(column => row[column])));
    if (page.length < PAGE) break;
  }
  if (!rows.length) throw new Error(`${name}: sem registros`);
  return { columns, rows };
}

/** Lido antes das linhas; `null` enquanto a tabela catalog_changes não existir (404). */
async function latestSeq() {
  try {
    const [row] = await request("catalog_changes?select=seq&order=seq.desc&limit=1");
    return Number(row?.seq ?? 0);
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
}

try {
  const seq = await latestSeq();
  const [settings] = await request("platform_settings?select=all_prices_visible&id=eq.global");
  const snapshot = {
    version: 1,
    seq,
    generatedAt: new Date().toISOString(),
    allPricesVisible: Boolean(settings?.all_prices_visible),
    establishments: await table("establishments"),
    products: await table("products"),
    prices: await table("prices"),
  };
  await mkdir("public/catalogo", { recursive: true });
  await writeFile(`${TARGET}.tmp`, JSON.stringify(snapshot));
  await rename(`${TARGET}.tmp`, TARGET);
  console.log(`catalogo.json atualizado (${snapshot.products.rows.length} produtos, ${snapshot.prices.rows.length} preços)`);
} catch (error) {
  console.warn(`catalogo.json mantido como está: ${error.message}`);
}
