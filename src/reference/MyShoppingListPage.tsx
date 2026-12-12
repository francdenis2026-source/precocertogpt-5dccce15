import { StoreNameLink } from "../components/catalog/StoreNameLink";
import { FormEvent, useDeferredValue, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BadgePercent, ChevronDown, ListPlus, LoaderCircle, MapPinned, Minus, PackageSearch, Plus, Sparkles, Store, Trash2, TrendingDown, Trophy, X } from "lucide-react";
import { fetchCatalog } from "../data/remoteCatalog";
import type { Product, ProductOffer } from "../data/catalog";
import { supabase } from "../lib/supabase";
import { liveSuggest, type LiveSuggestion } from "../lib/liveDetection";
import { matchesQueryFamily } from "../lib/productSearch";
import { formatCategoryLabel } from "../lib/categoryLabels";
import { PromoBadge } from "../components/catalog/PriceChangeBadge";
import { AppDock, PublicFooter, PublicHeader } from "./PublicChrome";
import "./MyShoppingListPage.css";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const norm = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const STOP = new Set(["de", "do", "da", "dos", "das", "e", "com", "para", "o", "a"]);

type Item = { id: string; text: string; qty: number; kg?: boolean; pinned?: string };
type SortMode = "price" | "promo";
type Pick = { product: Product; offer: ProductOffer; saving: number };

function tokens(text: string) { return norm(text).split(" ").filter(t => t && !STOP.has(t)); }

function matchProducts(products: Product[], text: string): Product[] {
  const tks = tokens(text);
  if (!tks.length) return [];
  const all = products.filter(p => {
    const hay = ` ${norm(`${p.name} ${p.brand} ${p.category} ${p.size} ${p.unit}`)} `;
    return tks.every(t => hay.includes(` ${t}`)) || matchesQueryFamily(p, text);
  });
  // "cebola" não deve achar "Salgadinho sabor Cebola", nem "batata" achar
  // "Batata Doce": o que vem depois de "sabor" ou um tipo diferente do
  // produto só conta se a pessoa escreveu essa palavra.
  const VARIANT = ["doce", "roxa", "palha", "palito", "frita", "baroa", "ralada", "desidratada", "inglesa", "salsa"];
  return all.filter(p => {
    const name = ` ${norm(p.name)} `;
    if (tks.some(t => new RegExp(` (sabor|aroma|tempero|caldo) (de )?${t} `).test(name))) return false;
    return !VARIANT.some(v => name.includes(` ${v} `) && !tks.includes(v) && name.indexOf(` ${v} `) < 12);
  });
}

const fmtQty = (it: Item) => it.kg ? `${it.qty.toLocaleString("pt-BR", { maximumFractionDigits: 3 })} kg` : String(it.qty);

/** Lê "2 arroz", "2,35 kg frango", "500 g calabresa" ou só "feijão". */
function parseEntry(raw: string): Omit<Item, "id"> {
  const m = raw.match(/^(\d+(?:[.,]\d+)?)\s*(kg|quilos?|g|gramas?|x|un|unid|unidades?)?\s+(.+)$/i);
  if (!m) return { text: raw, qty: 1 };
  let qty = Number(m[1].replace(",", "."));
  const unit = (m[2] || "").toLowerCase();
  let text = m[3].trim();
  const byWeight = /^(kg|quilo|g|grama)/.test(unit);
  if (/^(g|grama)/.test(unit)) qty = qty / 1000;
  if (byWeight && !/\bkg\b/i.test(text)) text = `${text} kg`;
  if (!byWeight) qty = Math.max(1, Math.round(qty));
  return { text, qty: qty > 0 ? qty : 1, kg: byWeight || undefined };
}

type PlanLine = { item: Item; product: Product; value: number };
type Plan = { key: string; label: string; stores: number; total: number; covered: number; groups: Array<{ id: string; name: string; subtotal: number; lines: PlanLine[] }> };

/** Monta os planos de compra: 1, 2 ou 3 comércios, e cada item no mais barato. */
function buildPlans(items: Item[], matchesById: Map<string, Product[]>, stores: Array<[string, string]>): Plan[] {
  // Melhor preço de cada item em cada loja.
  const cell = items.map(it => {
    const m = new Map<string, { product: Product; value: number }>();
    let candidates = matchesById.get(it.id) ?? [];
    if (it.pinned) { const pin = candidates.filter(p => String(p.id) === it.pinned); if (pin.length) candidates = pin; }
    for (const p of candidates) for (const o of offersOf(p)) {
      const sid = String(o.establishmentId), cur = m.get(sid);
      if (!cur || o.value < cur.value) m.set(sid, { product: p, value: o.value });
    }
    return m;
  });
  const name = new Map(stores);
  const useful = stores.map(s => s[0]).filter(id => cell.some(c => c.has(id)));
  const evaluate = (ids: string[]) => {
    let total = 0, covered = 0;
    const groups = new Map<string, PlanLine[]>();
    items.forEach((it, i) => {
      let best: { id: string; product: Product; value: number } | null = null;
      for (const id of ids) { const c = cell[i].get(id); if (c && (!best || c.value < best.value)) best = { id, ...c }; }
      if (!best) return;
      covered++; total += best.value * it.qty;
      (groups.get(best.id) ?? groups.set(best.id, []).get(best.id)!).push({ item: it, product: best.product, value: best.value });
    });
    return { total, covered, groups };
  };
  const pick = (k: number) => {
    let best: (ReturnType<typeof evaluate> & { ids: string[] }) | null = null;
    const rec = (start: number, chosen: string[]) => {
      if (chosen.length === k) {
        const r = evaluate(chosen);
        if (!best || r.covered > best.covered || (r.covered === best.covered && r.total < best.total - 0.001)) best = { ...r, ids: [...chosen] };
        return;
      }
      for (let i = start; i < useful.length; i++) rec(i + 1, [...chosen, useful[i]]);
    };
    rec(0, []);
    return best as (ReturnType<typeof evaluate> & { ids: string[] }) | null;
  };
  const toPlan = (key: string, label: string, r: ReturnType<typeof evaluate> | null): Plan | null => r && r.covered ? ({
    key, label, total: r.total, covered: r.covered, stores: r.groups.size,
    groups: [...r.groups.entries()].map(([id, lines]) => ({ id, name: name.get(id) ?? "Loja", lines, subtotal: lines.reduce((s, l) => s + l.value * l.item.qty, 0) })).sort((a, b) => b.subtotal - a.subtotal),
  }) : null;
  const plans: Plan[] = [];
  const max = Math.min(3, useful.length);
  for (let k = 1; k <= max; k++) {
    const p = toPlan(`k${k}`, k === 1 ? "1 comércio" : `${k} comércios`, pick(k));
    if (p && !plans.some(x => x.stores === p.stores && Math.abs(x.total - p.total) < 0.005 && x.covered === p.covered)) plans.push(p);
  }
  const cheapest = toPlan("all", "Mais barato", evaluate(useful));
  if (cheapest && !plans.some(x => Math.abs(x.total - cheapest.total) < 0.005 && x.covered === cheapest.covered)) plans.push(cheapest);
  return plans;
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
  const [planKey, setPlanKey] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [hi, setHi] = useState(-1);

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
      let next: Item[] = saved?.items ?? [];
      if (saved?.items) { setStore(saved.store ?? "all"); setSort((saved.sort as SortMode) ?? "price"); }
      // Vindo do botão "Pôr na Minha lista" (/minha-lista?add=Nome do produto).
      const add = new URLSearchParams(window.location.search).get("add");
      if (add) {
        if (!next.some(i => i.text.toLowerCase() === add.toLowerCase())) next = [...next, { id: uid(), ...parseEntry(add) }];
        window.history.replaceState(null, "", window.location.pathname);
      }
      setItems(next);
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

  const plans = useMemo(() => products ? buildPlans(items, matchesById, stores) : [], [products, items, matchesById, stores]);
  // Recomendado: cada comércio a mais precisa economizar pelo menos R$ 5 (o deslocamento).
  const maxCovered = Math.max(0, ...plans.map(p => p.covered));
  const recommended = plans.filter(p => p.covered === maxCovered).sort((a, b) => (a.total + 5 * a.stores) - (b.total + 5 * b.stores))[0];
  const activePlan = plans.find(p => p.key === planKey) ?? recommended;
  const base = plans.find(p => p.key === "k1");

  // Detecção ao vivo: sugere produtos para o trecho que está sendo digitado.
  const segment = draft.split(/\n|;|,(?!\d)/).pop() ?? "";
  const qtyPrefix = segment.match(/^\s*(\d+(?:[.,]\d+)?\s*(?:kg|quilos?|g|gramas?|x|un|unid|unidades?)?\s+)/i)?.[1] ?? "";
  const deferredQuery = useDeferredValue(segment.slice(qtyPrefix.length).trim());
  const live = useMemo(() => products && deferredQuery.length >= 2 ? liveSuggest(products, deferredQuery, 7) : null, [products, deferredQuery]);
  useEffect(() => setHi(-1), [deferredQuery]);

  function choose(sug: LiveSuggestion) {
    const entry = parseEntry(`${qtyPrefix}${sug.name}`.trim());
    setItems(prev => [...prev, { id: uid(), ...entry, pinned: String(sug.product.id) }]);
    setDraft(d => d.slice(0, d.length - segment.length).replace(/[\s,;]+$/, ""));
    setHi(-1);
  }

  function add(e: FormEvent) {
    e.preventDefault();
    const parts = draft.split(/\n|;|,(?!\d)/).map(s => s.trim()).filter(Boolean);
    if (!parts.length) return;
    setItems(prev => [...prev, ...parts.map(text => ({ id: uid(), ...parseEntry(text) }))]);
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
        <div className="msl-live">
        <textarea value={draft} onChange={e => { setDraft(e.target.value); setTyping(true); }} rows={2}
          onFocus={() => setTyping(true)} onBlur={() => window.setTimeout(() => setTyping(false), 150)}
          role="combobox" aria-expanded={Boolean(typing && live?.items.length)} aria-controls="msl-live-list" aria-autocomplete="list"
          placeholder="Ex.: 2 arroz miragina 1kg, 4 lamen nissin, 2,35 kg frango, 500 g calabresa"
          onKeyDown={e => {
            const list = typing ? live?.items ?? [] : [];
            if (e.key === "ArrowDown" && list.length) { e.preventDefault(); setHi(h => (h + 1) % list.length); return; }
            if (e.key === "ArrowUp" && list.length) { e.preventDefault(); setHi(h => (h <= 0 ? list.length : h) - 1); return; }
            if (e.key === "Escape") { setTyping(false); return; }
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              if (hi >= 0 && list[hi]) choose(list[hi]); else add(e as unknown as FormEvent);
            }
          }} />
        {typing && live && deferredQuery.length >= 2 && <div className="msl-live__pop" id="msl-live-list" role="listbox">
          {live.items.length === 0
            ? <p className="msl-live__none">Nada parecido com “{deferredQuery}”. Tente outra palavra ou a marca.</p>
            : <>
              <p className="msl-live__head">{live.exact ? <>Produtos para “{deferredQuery}”</> : <>Não achamos “{deferredQuery}” exato. <b>Você quis dizer:</b></>}</p>
              <ul>{live.items.map((sug, i) => <li key={sug.key}>
                <button type="button" role="option" aria-selected={i === hi} className={i === hi ? "is-hi" : undefined}
                  onMouseDown={e => e.preventDefault()} onClick={() => choose(sug)} onMouseEnter={() => setHi(i)}>
                  <span><strong>{sug.name}</strong><small>{sug.stores} loja{sug.stores === 1 ? "" : "s"}{sug.fuzzy ? " · nome parecido" : ""}</small></span>
                  <b>a partir de {brl.format(sug.minPrice)}</b>
                </button>
              </li>)}</ul>
              <p className="msl-live__tip">↑ ↓ para escolher · Enter adiciona · ou continue digitando</p>
            </>}
        </div>}
        </div>
        <button type="submit"><Plus aria-hidden="true" /> Adicionar</button>
        <small>Separe por linha ou ponto e vírgula. Número na frente é a quantidade (“3 sabonete”); para peso use kg ou g (“0,5 kg cebola”).</small>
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

      {activePlan && <section className="msl-plan" aria-labelledby="msl-plan-title">
        <header>
          <div><span><Sparkles aria-hidden="true" /> LISTA INTELIGENTE</span><h2 id="msl-plan-title">Onde comprar para gastar menos</h2></div>
          <div className="msl-plan__tabs" role="tablist">
            {plans.map(p => <button key={p.key} type="button" role="tab" aria-selected={p.key === activePlan.key} onClick={() => setPlanKey(p.key)}>
              <small>{p.label}{p === recommended ? " · recomendado" : ""}</small><b>{brl.format(p.total)}</b>
            </button>)}
          </div>
        </header>
        <div className="msl-plan__summary">
          <div><small>Total desta opção</small><strong>{brl.format(activePlan.total)}</strong></div>
          {base && activePlan.key !== "k1" && base.covered === activePlan.covered && base.total - activePlan.total > 0.004 && <div className="is-save"><small>Economia</small><strong>{brl.format(base.total - activePlan.total)}</strong><em>em vez de tudo em {base.groups[0]?.name}</em></div>}
          <div><small>Itens</small><strong>{activePlan.covered} de {items.length}</strong>{activePlan.covered < items.length && <em>{items.length - activePlan.covered} sem preço {activePlan.stores < 3 ? "nestas lojas" : "cadastrado"}</em>}</div>
          <div><small>Comércios</small><strong>{activePlan.stores}</strong></div>
        </div>
        <div className="msl-plan__stores">
          {activePlan.groups.map(g => <article key={g.id}>
            <header><MapPinned aria-hidden="true" /><strong>{g.name}</strong><b>{brl.format(g.subtotal)}</b></header>
            <ul>{g.lines.map(l => <li key={l.item.id}>
              <span><strong>{l.product.name}</strong><small>{fmtQty(l.item)} × {brl.format(l.value)}{l.item.kg ? "/kg" : ""}</small></span>
              <b>{brl.format(l.value * l.item.qty)}</b>
            </li>)}</ul>
          </article>)}
        </div>
        {activePlan.covered < items.length && <p className="msl-plan__missing">Fora desta opção: {items.filter(it => !activePlan.groups.some(g => g.lines.some(l => l.item.id === it.id))).map(it => it.text).join(", ")}.</p>}
        <p className="msl-plan__note">Preços cadastrados no Preço Certo; o recomendado considera R$ 5 de deslocamento por comércio a mais. Confira na hora da compra.</p>
      </section>}

      {items.length === 0 ? <div className="msl-empty"><PackageSearch aria-hidden="true" /><h2>Sua lista está vazia</h2><p>Adicione os produtos acima para comparar os preços.</p></div> :
      <div className="msl-layout">
        <ol className="msl-items">
          {rows.map(({ item, options, pick }) => <li key={item.id} className={pick ? undefined : "is-missing"}>
            <div className="msl-item__top">
              <div className="msl-qty">
                <button type="button" aria-label="Diminuir" onClick={() => update(item.id, { qty: item.kg ? Math.max(0.05, +(item.qty - 0.1).toFixed(3)) : Math.max(1, item.qty - 1) })}><Minus /></button>
                <input key={`${item.id}-${item.qty}`} defaultValue={item.qty.toLocaleString("pt-BR", { maximumFractionDigits: 3 })} inputMode="decimal" aria-label={item.kg ? "Peso em kg" : "Quantidade"}
                  onBlur={e => { const v = Number(e.target.value.replace(",", ".")); if (v > 0) update(item.id, { qty: item.kg ? v : Math.round(v) || 1 }); }}
                  onKeyDown={e => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
                {item.kg && <em>kg</em>}
                <button type="button" aria-label="Aumentar" onClick={() => update(item.id, { qty: item.kg ? +(item.qty + 0.1).toFixed(3) : item.qty + 1 })}><Plus /></button>
              </div>
              <div className="msl-item__body">
                <small>{item.text}</small>
                {pick ? <>
                  <Link to={`/produto/${pick.product.slug || pick.product.id}`}><strong>{pick.product.name}</strong></Link>
                  <span className="msl-store"><StoreNameLink name={pick.offer.establishment} slug={pick.offer.establishmentSlug} id={pick.offer.establishmentId} />{pick.offer.promo && <PromoBadge promo={pick.offer.promo} />}{!pick.offer.promo && pick.saving > 0 && <em className="msl-drop">baixou {brl.format(pick.saving)}</em>}</span>
                </> : <>
                  <strong className="msl-none">{products === null ? "Procurando…" : store === "all" ? "Não encontrado no catálogo" : "Esta loja não tem esse produto"}</strong>
                  {products && store === "all" && (() => {
                    const alt = liveSuggest(products, item.text.replace(/\s+kg$/i, ""), 3).items;
                    return alt.length > 0 && <span className="msl-didyou">Você quis dizer: {alt.map(a => <button key={a.key} type="button" onClick={() => update(item.id, { text: item.kg && !/kg/i.test(a.name) ? `${a.name} kg` : a.name, pinned: String(a.product.id) })}>{a.name}</button>)}</span>;
                  })()}
                </>}
              </div>
              <div className="msl-item__price">
                {pick && <><b>{brl.format(pick.offer.value * item.qty)}</b>{(item.kg || item.qty > 1) && <small>{brl.format(pick.offer.value)}{item.kg ? "/kg" : " cada"}</small>}</>}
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
