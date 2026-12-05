import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BadgePercent, ChevronDown, ListPlus, LoaderCircle, Minus, PackageSearch, Plus, Store, Trash2, TrendingDown, Trophy, X } from "lucide-react";
import { fetchCatalog } from "../data/remoteCatalog";
import type { Product, ProductOffer } from "../data/catalog";
import { supabase } from "../lib/supabase";
import { formatCategoryLabel } from "../lib/categoryLabels";
import { PromoBadge } from "../components/catalog/PriceChangeBadge";
import { AppDock, PublicFooter, PublicHeader } from "./PublicChrome";
import "./MyShoppingListPage.css";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const norm = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const STOP = new Set(["de", "do", "da", "dos", "das", "e", "com", "para", "o", "a"]);

type Item = { id: string; text: string; qty: number; pinned?: string };
type SortMode = "price" | "promo";
type Pick = { product: Product; offer: ProductOffer; saving: number };

function tokens(text: string) { return norm(text).split(" ").filter(t => t && !STOP.has(t)); }

function matchProducts(products: Product[], text: string): Product[] {
  const tks = tokens(text);
  if (!tks.length) return [];
  return products.filter(p => {
    const hay = ` ${norm(`${p.name} ${p.brand} ${p.category} ${p.size}${p.unit}`)} `;
    return tks.every(t => hay.includes(` ${t}`));
  });
}

/** Quanto o cliente economiza nessa oferta: promoção ativa ou queda desde o preço anterior. */
function offerSaving(o: ProductOffer) {
  const ref = o.promo?.regularPrice ?? o.previousPrice;
  return ref && ref > o.value ? ref - o.value : 0;
}

function offersOf(p: Product): ProductOffer[] {
  const list = (p.offers ?? []).filter(o => o.value > 0);
  if (list.length) return list;
  return p.minPrice > 0 ? [{ establishmentId: p.establishmentId, establishmentSlug: p.establishmentSlug, establishment: p.establishment, neighborhood: p.neighborhood, storeColor: p.storeColor, value: p.minPrice, capturedAt: p.capturedAt }] : [];
}

function better(a: Pick, b: Pick, sort: SortMode) {
  if (sort === "promo") {
    const pa = a.offer.promo ? 1 : 0, pb = b.offer.promo ? 1 : 0;
    if (pa !== pb) return pb - pa;
    if (a.saving !== b.saving) return b.saving - a.saving;
  }
  return a.offer.value - b.offer.value;
}

function picksFor(matches: Product[], store: string, sort: SortMode): Pick[] {
  const picks: Pick[] = [];
  for (const product of matches) {
    const offers = offersOf(product).filter(o => store === "all" || String(o.establishmentId) === store);
    if (!offers.length) continue;
    const best = offers.map(offer => ({ product, offer, saving: offerSaving(offer) })).sort((a, b) => better(a, b, sort))[0];
    picks.push(best);
  }
  return picks.sort((a, b) => better(a, b, sort));
}

const uid = () => Math.random().toString(36).slice(2, 10);

export function MyShoppingListPage() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [userKey, setUserKey] = useState<string | null>(null);
  const [cloudUser, setCloudUser] = useState<string | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [draft, setDraft] = useState("");
  const [store, setStore] = useState("all");
  const [sort, setSort] = useState<SortMode>("price");
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetchCatalog().then(d => { if (alive) setProducts(d.products); }).catch(() => alive && setProducts([]));
    const session = supabase ? supabase.auth.getSession().then(r => r.data.session) : Promise.resolve(null);
    session.then(async sess => {
      if (!alive) return;
      const id = sess?.user.id ?? null;
      const key = `pc-minha-lista:${id ?? "anon"}`;
      let saved: { items?: Item[]; store?: string; sort?: SortMode } | null = null;
      try { saved = JSON.parse(localStorage.getItem(key) || "null"); } catch { /* sem armazenamento */ }
      // Na conta (tabela my_shopping_list); se a tabela ainda não existir, fica só no navegador.
      if (supabase && id) {
        const { data, error } = await supabase.from("my_shopping_list").select("items,store,sort").eq("user_id", id).maybeSingle();
        if (!error) { setCloudUser(id); if (data) saved = data as typeof saved; }
      }
      if (!alive) return;
      if (saved?.items) { setItems(saved.items); setStore(saved.store ?? "all"); setSort((saved.sort as SortMode) ?? "price"); }
      setUserKey(key);
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!userKey) return;
    try { localStorage.setItem(userKey, JSON.stringify({ items, store, sort })); } catch { /* sem armazenamento */ }
    if (!supabase || !cloudUser) return;
    const client = supabase;
    const timer = window.setTimeout(() => {
      void client.from("my_shopping_list").upsert({ user_id: cloudUser, items, store, sort, updated_at: new Date().toISOString() });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [items, store, sort, userKey, cloudUser]);

  const stores = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of products ?? []) for (const o of offersOf(p)) map.set(String(o.establishmentId), o.establishment);
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  }, [products]);

  const matchesById = useMemo(() => {
    const m = new Map<string, Product[]>();
    for (const it of items) m.set(it.id, products ? matchProducts(products, it.text) : []);
    return m;
  }, [items, products]);

  const rows = useMemo(() => items.map(it => {
    const options = picksFor(matchesById.get(it.id) ?? [], store, sort);
    const pinned = it.pinned ? options.find(o => String(o.product.id) === it.pinned) : undefined;
    return { item: it, options, pick: pinned ?? options[0] };
  }), [items, matchesById, store, sort]);

  const found = rows.filter(r => r.pick);
  const total = found.reduce((s, r) => s + r.pick!.offer.value * r.item.qty, 0);
  const savings = found.reduce((s, r) => s + r.pick!.saving * r.item.qty, 0);
  const storesUsed = new Set(found.map(r => r.pick!.offer.establishment)).size;
  const promos = found.filter(r => r.pick!.saving > 0 || r.pick!.offer.promo);

  // Tudo numa loja só: para cada loja, o melhor produto de cada item lá dentro.
  const ranking = useMemo(() => {
    if (!items.length) return [];
    return stores.map(([id, name]) => {
      let sum = 0, got = 0;
      for (const it of items) {
        const pick = picksFor(matchesById.get(it.id) ?? [], id, "price")[0];
        if (pick) { sum += pick.offer.value * it.qty; got++; }
      }
      return { id, name, sum, got };
    }).filter(r => r.got > 0).sort((a, b) => b.got - a.got || a.sum - b.sum).slice(0, 6);
  }, [stores, items, matchesById]);

  function add(e: FormEvent) {
    e.preventDefault();
    const parts = draft.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
    if (!parts.length) return;
    setItems(prev => [...prev, ...parts.map(text => {
      const m = text.match(/^(\d+)\s*x?\s+(.+)$/i);
      return { id: uid(), text: m ? m[2] : text, qty: m ? Math.max(1, Number(m[1])) : 1 };
    })]);
    setDraft("");
  }
  const update = (id: string, patch: Partial<Item>) => setItems(prev => prev.map(i => i.id === id ? { ...i, ...patch } : i));
  const remove = (id: string) => setItems(prev => prev.filter(i => i.id !== id));

  return <div className="ref-page msl-page">
    <PublicHeader current="basket" />
    <main className="msl-shell">
      <header className="msl-hero">
        <span><ListPlus aria-hidden="true" /> MINHA LISTA DE COMPRAS</span>
        <h1>Monte sua lista e veja onde sai mais barato</h1>
        <p>Escreva os produtos do seu jeito. O Preço Certo procura em todos os comércios cadastrados e mostra o menor preço, as promoções e qual loja resolve a compra inteira.</p>
      </header>

      <form className="msl-add" onSubmit={add}>
        <textarea value={draft} onChange={e => setDraft(e.target.value)} rows={2}
          placeholder="Ex.: 2 arroz 5kg, feijão, leite ninho, óleo de soja"
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); add(e as unknown as FormEvent); } }} />
        <button type="submit"><Plus aria-hidden="true" /> Adicionar</button>
        <small>Separe por vírgula ou linha. Coloque o número na frente para a quantidade (ex.: “3 sabonete”).</small>
      </form>

      {items.length > 0 && <div className="msl-filters">
        <label><Store aria-hidden="true" /><select value={store} onChange={e => setStore(e.target.value)} aria-label="Filtrar por comércio">
          <option value="all">Todos os comércios</option>
          {stores.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select></label>
        <div className="msl-seg" role="group" aria-label="Ordenar por">
          <button type="button" aria-pressed={sort === "price"} onClick={() => setSort("price")}><TrendingDown aria-hidden="true" /> Menor preço</button>
          <button type="button" aria-pressed={sort === "promo"} onClick={() => setSort("promo")}><BadgePercent aria-hidden="true" /> Melhores promoções</button>
        </div>
        <button type="button" className="msl-clear" onClick={() => { if (confirm("Limpar toda a lista?")) setItems([]); }}><Trash2 aria-hidden="true" /> Limpar</button>
      </div>}

      {products === null && items.length > 0 && <p className="msl-loading"><LoaderCircle aria-hidden="true" /> Buscando preços…</p>}

      {items.length === 0 ? <div className="msl-empty"><PackageSearch aria-hidden="true" /><h2>Sua lista está vazia</h2><p>Adicione os produtos acima para comparar os preços.</p></div> :
      <div className="msl-layout">
        <ol className="msl-items">
          {rows.map(({ item, options, pick }) => <li key={item.id} className={pick ? undefined : "is-missing"}>
            <div className="msl-item__top">
              <div className="msl-qty">
                <button type="button" aria-label="Diminuir" onClick={() => update(item.id, { qty: Math.max(1, item.qty - 1) })}><Minus /></button>
                <b>{item.qty}</b>
                <button type="button" aria-label="Aumentar" onClick={() => update(item.id, { qty: item.qty + 1 })}><Plus /></button>
              </div>
              <div className="msl-item__body">
                <small>{item.text}</small>
                {pick ? <>
                  <Link to={`/produto/${pick.product.slug || pick.product.id}`}><strong>{pick.product.name}</strong></Link>
                  <span className="msl-store">{pick.offer.establishment}{pick.offer.promo && <PromoBadge promo={pick.offer.promo} />}{!pick.offer.promo && pick.saving > 0 && <em className="msl-drop">baixou {brl.format(pick.saving)}</em>}</span>
                </> : <strong className="msl-none">{products === null ? "Procurando…" : store === "all" ? "Não encontrado no catálogo" : "Esta loja não tem esse produto"}</strong>}
              </div>
              <div className="msl-item__price">
                {pick && <><b>{brl.format(pick.offer.value * item.qty)}</b>{item.qty > 1 && <small>{brl.format(pick.offer.value)} cada</small>}</>}
              </div>
              <button type="button" className="msl-remove" aria-label={`Remover ${item.text}`} onClick={() => remove(item.id)}><X /></button>
            </div>
            {options.length > 1 && <>
              <button type="button" className="msl-more" aria-expanded={open === item.id} onClick={() => setOpen(open === item.id ? null : item.id)}>
                {options.length - 1} outra{options.length > 2 ? "s" : ""} opç{options.length > 2 ? "ões" : "ão"} <ChevronDown aria-hidden="true" />
              </button>
              {open === item.id && <ul className="msl-options">
                {options.slice(0, 12).map(o => <li key={String(o.product.id)}>
                  <button type="button" className={pick && String(pick.product.id) === String(o.product.id) ? "is-picked" : undefined}
                    onClick={() => { update(item.id, { pinned: String(o.product.id) }); setOpen(null); }}>
                    <span><strong>{o.product.name}</strong><small>{formatCategoryLabel(o.product.category)} · {o.offer.establishment}{o.offer.promo ? " · promoção" : ""}</small></span>
                    <b>{brl.format(o.offer.value)}</b>
                  </button>
                </li>)}
              </ul>}
            </>}
          </li>)}
        </ol>

        <aside className="msl-summary">
          <section className="msl-card msl-total">
            <small>{store === "all" ? "Comprando cada item onde é mais barato" : `Tudo em ${stores.find(s => s[0] === store)?.[1] ?? "uma loja"}`}</small>
            <strong>{brl.format(total)}</strong>
            <p>{found.length} de {items.length} itens encontrados{store === "all" && found.length ? ` · ${storesUsed} loja${storesUsed > 1 ? "s" : ""}` : ""}</p>
            {savings > 0 && <p className="msl-save">Economia com promoções e quedas: <b>{brl.format(savings)}</b></p>}
          </section>

          {ranking.length > 0 && <section className="msl-card">
            <h2><Trophy aria-hidden="true" /> Tudo numa loja só</h2>
            <ol className="msl-rank">
              {ranking.map(r => <li key={r.id}><button type="button" className={store === r.id ? "is-active" : undefined} onClick={() => setStore(store === r.id ? "all" : r.id)}>
                <span><strong>{r.name}</strong><small>{r.got === items.length ? "tem todos os itens" : `tem ${r.got} de ${items.length}`}</small></span>
                <b>{brl.format(r.sum)}</b>
              </button></li>)}
            </ol>
          </section>}

          {promos.length > 0 && <section className="msl-card">
            <h2><BadgePercent aria-hidden="true" /> Promoções na sua lista</h2>
            <ul className="msl-promos">
              {promos.map(r => <li key={r.item.id}><span>{r.pick!.product.name}<small>{r.pick!.offer.establishment}</small></span><b>{brl.format(r.pick!.offer.value)}</b></li>)}
            </ul>
          </section>}
        </aside>
      </div>}
    </main>
    <AppDock current="basket" />
    <PublicFooter />
  </div>;
}
