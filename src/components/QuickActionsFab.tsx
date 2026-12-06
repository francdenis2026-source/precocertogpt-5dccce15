import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight, BadgePercent, Clock3, ListPlus, Search, Store, TrendingDown, X, Zap } from "lucide-react";
import { fetchCatalog } from "../data/remoteCatalog";
import type { Product, ProductOffer } from "../data/catalog";
import { buildComparableOffers } from "../lib/productSearch";
import "./QuickActionsFab.css";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const when = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso); if (Number.isNaN(d.getTime())) return "";
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (days <= 0) return "hoje";
  if (days === 1) return "ontem";
  if (days < 30) return `há ${days} dias`;
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
};

type Row = { product: Product; offer: ProductOffer };
type Tab = { key: string; label: string; icon: typeof Clock3; rows: Row[]; empty: string; mode: "recent" | "cheap" | "change" };

function offersOf(p: Product): ProductOffer[] {
  return (p.offers ?? []).filter(o => o.value > 0);
}
const change = (o: ProductOffer) => {
  const ref = o.promo?.regularPrice ?? o.previousPrice;
  return ref && Math.abs(ref - o.value) > 0.004 ? { from: ref, pct: ((o.value - ref) / ref) * 100 } : null;
};

/**
 * Botão "Ações rápidas", presente em todas as telas públicas.
 * Num produto: preço mais recente, mais barato e mudanças de preço daquele item.
 * Numa loja: o que foi atualizado ali, quedas e promoções.
 * No resto do site: atualizações recentes, maiores quedas e promoções.
 */
export function QuickActionsFab() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [tab, setTab] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const hidden = /^\/(admin|painel|login|cadastro|entrar|auth|redefinir)/.test(pathname);

  useEffect(() => { setOpen(false); setTab(null); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    if (!products) fetchCatalog().then(d => setProducts(d.products)).catch(() => setProducts([]));
    closeRef.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open, products]);

  const context = useMemo(() => {
    if (!products) return null;
    const prod = pathname.match(/^\/produto\/([^/?#]+)/);
    if (prod) {
      const id = decodeURIComponent(prod[1]);
      const product = products.find(p => p.slug === id || String(p.id) === id);
      if (product) return { kind: "product" as const, product };
    }
    const st = pathname.match(/^\/(estabelecimento|loja)\/([^/?#]+)/);
    if (st) {
      const slug = decodeURIComponent(st[2]);
      for (const p of products) for (const o of offersOf(p)) if (o.establishmentSlug === slug || String(o.establishmentId) === slug) return { kind: "store" as const, id: String(o.establishmentId), name: o.establishment };
    }
    return { kind: "site" as const };
  }, [products, pathname]);

  const tabs: Tab[] = useMemo(() => {
    if (!products || !context) return [];
    if (context.kind === "product") {
      // Mesmo produto cadastrado mais de uma vez (uma por loja): junta todas, como a página faz.
      const byStore = new Map<string, Row>();
      for (const offer of buildComparableOffers(products, context.product)) {
        const key = String(offer.establishmentId), cur = byStore.get(key);
        if (!cur || offer.value < cur.offer.value) byStore.set(key, { product: context.product, offer });
      }
      const rows = byStore.size ? [...byStore.values()] : offersOf(context.product).map(offer => ({ product: context.product, offer }));
      return [
        { key: "recent", label: "Preço mais recente", icon: Clock3, mode: "recent", empty: "Sem preços registrados.", rows: [...rows].sort((a, b) => (b.offer.capturedAt || "").localeCompare(a.offer.capturedAt || "")) },
        { key: "cheap", label: "Mais barato", icon: TrendingDown, mode: "cheap", empty: "Sem preços registrados.", rows: [...rows].sort((a, b) => a.offer.value - b.offer.value) },
        { key: "change", label: "Atualizações", icon: ArrowUpRight, mode: "change", empty: "Nenhuma mudança de preço registrada para este produto ainda.", rows: rows.filter(r => change(r.offer)).sort((a, b) => (b.offer.capturedAt || "").localeCompare(a.offer.capturedAt || "")) },
      ];
    }
    let all: Row[] = [];
    for (const p of products) for (const offer of offersOf(p)) all.push({ product: p, offer });
    if (context.kind === "store") all = all.filter(r => String(r.offer.establishmentId) === context.id);
    const recent = [...all].sort((a, b) => (b.offer.capturedAt || "").localeCompare(a.offer.capturedAt || "")).slice(0, 15);
    const drops = all.filter(r => (change(r.offer)?.pct ?? 0) < 0).sort((a, b) => change(a.offer)!.pct - change(b.offer)!.pct).slice(0, 15);
    const promos = all.filter(r => r.offer.promo).sort((a, b) => (change(a.offer)?.pct ?? 0) - (change(b.offer)?.pct ?? 0)).slice(0, 15);
    const here = context.kind === "store" ? " nesta loja" : "";
    return [
      { key: "recent", label: "Atualizados agora", icon: Clock3, mode: "recent", empty: `Nenhum preço atualizado${here}.`, rows: recent },
      { key: "drops", label: "Preço caiu", icon: TrendingDown, mode: "change", empty: `Nenhuma queda de preço registrada${here}.`, rows: drops },
      { key: "promos", label: "Promoções", icon: BadgePercent, mode: "change", empty: `Nenhuma promoção ativa${here} agora.`, rows: promos },
    ];
  }, [products, context]);

  if (hidden) return null;
  const active = tabs.find(t => t.key === tab) ?? tabs[0];
  const title = context?.kind === "product" ? context.product.name : context?.kind === "store" ? context.name : "Preços em Feijó";
  const cheapest = context?.kind === "product" ? tabs[1]?.rows[0] : undefined;

  return <>
    <button type="button" className={`pc-qa-fab${open ? " is-open" : ""}`} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(v => !v)}>
      <Zap aria-hidden="true" /><span>Ações rápidas</span>
    </button>
    {open && createPortal(<div className="pc-qa" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setOpen(false); }}>
      <section className="pc-qa__panel" role="dialog" aria-modal="true" aria-labelledby="pc-qa-title">
        <header>
          <span><Zap aria-hidden="true" /> AÇÕES RÁPIDAS</span>
          <h2 id="pc-qa-title">{title}</h2>
          <button ref={closeRef} type="button" className="pc-qa__close" aria-label="Fechar" onClick={() => setOpen(false)}><X aria-hidden="true" /></button>
        </header>

        {!products ? <p className="pc-qa__loading">Carregando preços…</p> : <>
          {cheapest && <div className="pc-qa__hero"><small>Mais barato agora</small><strong>{brl.format(cheapest.offer.value)}</strong><em>{cheapest.offer.establishment} · {when(cheapest.offer.capturedAt)}</em></div>}
          <div className="pc-qa__tabs" role="tablist">
            {tabs.map(t => <button key={t.key} type="button" role="tab" aria-selected={t.key === active?.key} onClick={() => setTab(t.key)}>
              <t.icon aria-hidden="true" /><span>{t.label}</span>{t.rows.length > 0 && <b>{t.rows.length}</b>}
            </button>)}
          </div>
          {active && (active.rows.length === 0 ? <p className="pc-qa__empty">{active.empty}</p> :
            <ul className="pc-qa__list">
              {active.rows.slice(0, 12).map(({ product, offer }) => {
                const ch = change(offer);
                const href = context?.kind === "product" ? `/estabelecimento/${offer.establishmentSlug || offer.establishmentId}` : `/produto/${product.slug || product.id}`;
                return <li key={`${product.id}-${offer.establishmentId}`}>
                  <Link to={href} onClick={() => setOpen(false)}>
                    <span>
                      <strong>{context?.kind === "product" ? offer.establishment : product.name}</strong>
                      <small>{context?.kind === "product" ? when(offer.capturedAt) : `${context?.kind === "store" ? "" : `${offer.establishment} · `}${when(offer.capturedAt)}`}{offer.promo ? ` · ${offer.promo.label || "promoção"}` : ""}</small>
                    </span>
                    <span className="pc-qa__price">
                      <b>{brl.format(offer.value)}</b>
                      {ch && active.mode !== "cheap" && <em className={ch.pct < 0 ? "is-down" : "is-up"}>{ch.pct < 0 ? <ArrowDownRight aria-hidden="true" /> : <ArrowUpRight aria-hidden="true" />}{brl.format(ch.from)} · {Math.abs(ch.pct).toFixed(0)}%</em>}
                    </span>
                  </Link>
                </li>;
              })}
            </ul>)}
        </>}

        <footer className="pc-qa__shortcuts">
          {context?.kind === "product"
            ? <button type="button" onClick={() => { setOpen(false); navigate(`/minha-lista?add=${encodeURIComponent(context.product.name)}`); }}><ListPlus aria-hidden="true" /> Pôr na Minha lista</button>
            : <Link to="/minha-lista" onClick={() => setOpen(false)}><ListPlus aria-hidden="true" /> Minha lista</Link>}
          <Link to={context?.kind === "product" ? `/buscar?q=${encodeURIComponent(context.product.name.split(" ").slice(0, 3).join(" "))}` : "/buscar"} onClick={() => setOpen(false)}><Search aria-hidden="true" /> {context?.kind === "product" ? "Parecidos" : "Buscar"}</Link>
          <Link to="/estabelecimentos" onClick={() => setOpen(false)}><Store aria-hidden="true" /> Lojas</Link>
        </footer>
      </section>
    </div>, document.body)}
  </>;
}
