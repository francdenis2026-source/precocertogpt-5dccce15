import { ArrowRight, BadgeCheck, ListChecks, Lock, Sparkles, Store as StoreIcon, WifiOff, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { categoryVisual } from "../components/catalog/CategoryPlaceholder";
import { RecentUpdates, ShareReceiptsBanner } from "../components/home/RecentUpdates";
import { ShoppingListPromo } from "../components/home/ShoppingListPromo";
import { SiteIntro } from "../components/home/SiteIntro";
import { buildCatalog, type CatalogPayload, type Product, type StoreRow, verifiedDatasetMetrics } from "../data/catalog";
import { buildRecentShowcase } from "../data/featuredRotation";
import { hasProfessionalProductPhoto } from "../data/productImageResolver";
import { fetchSectorCatalog, getCachedSectorCatalog } from "../data/sectorCatalog";
import { getStoreLogoUrl } from "../data/storeLogos";
import { categoryKey, formatCategoryLabel } from "../lib/categoryLabels";
import { readableName } from "../lib/displayName";
import { AppDock, PublicFooter } from "../reference/PublicChrome";
import { ProductCard, ProductCardSkeleton } from "../shop/ProductCard";
import { ProductPhoto } from "../shop/ProductPhoto";
import { ShopHeader } from "../shop/ShopHeader";
import { useIsGuest } from "../shop/useIsGuest";
import "../shop/home.css";

const initialCatalog = buildCatalog();
const integer = new Intl.NumberFormat("pt-BR");

const SHOWCASE = 12;
const SPREAD = 10;
const FREE_OFFERS = 4;
const FREE_STORES = 4;
const SIGNUP_HREF = "/cadastro?redirect=%2F";

const spread = (product: Product) => Math.max(0, product.maxPrice - product.minPrice);

type CategoryTile = { label: string; count: number; category: string; product?: Product };

/** Categorias com mais produtos, cada uma com a foto do seu item mais comparado. */
function buildCategories(products: Product[]): CategoryTile[] {
  const tiles = new Map<string, CategoryTile>();
  for (const product of products) {
    if (!categoryKey(product.category)) continue;
    const label = formatCategoryLabel(product.category);
    if (label === "Outros") continue;
    const tile = tiles.get(label) ?? { label, count: 0, category: product.category };
    tile.count += 1;
    if ((!tile.product || product.storeCount > tile.product.storeCount) && hasProfessionalProductPhoto(product)) tile.product = product;
    tiles.set(label, tile);
  }
  return [...tiles.values()].sort((a, b) => b.count - a.count).slice(0, 12);
}

function StoreMark({ store }: { store: StoreRow }) {
  const logo = getStoreLogoUrl(store.name);
  const [failed, setFailed] = useState(false);
  return (
    <span className="pcs-store__mark">
      {logo && !failed ? <img src={logo} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} /> : <StoreIcon aria-hidden="true" />}
    </span>
  );
}

function CategoryMark({ tile }: { tile: CategoryTile }) {
  const { Icon } = categoryVisual(tile.category);
  return tile.product ? <ProductPhoto product={tile.product} eager /> : <span className="pcs-photo"><span className="pcs-photo__none"><Icon aria-hidden="true" /></span></span>;
}

export function HomeNew2026() {
  const [snapshot] = useState(getCachedSectorCatalog);
  const [catalog, setCatalog] = useState<CatalogPayload>(() => snapshot ?? { ...initialCatalog, metrics: verifiedDatasetMetrics });
  const [loading, setLoading] = useState(!snapshot);
  // Uma atualização que falha mantém o último catálogo visível, com aviso.
  const [syncFailed, setSyncFailed] = useState(false);
  const [syncNoticeDismissed, setSyncNoticeDismissed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setSyncFailed(false);
      try {
        const value = await fetchSectorCatalog(loadAttempt > 0);
        if (active) { setCatalog(value); setSyncFailed(Boolean(value.stale)); }
      } catch {
        if (active) setSyncFailed(true);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [loadAttempt]);

  // Voltar para a aba/app depois de um tempo revalida o catálogo: sem isso o
  // celular mostrava contador e preços da visita anterior até fechar o app.
  useEffect(() => {
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") { hiddenAt = Date.now(); return; }
      if (hiddenAt && Date.now() - hiddenAt > 60_000) setLoadAttempt(value => value + 1);
      hiddenAt = 0;
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const products = useMemo(() => catalog.products.filter(product => product.minPrice > 0), [catalog.products]);
  // Vitrine por novidade: cadastrados ou com preço atualizado mais
  // recentemente primeiro (pedido do Franc, 21/12/2026).
  const recent = useMemo(() => buildRecentShowcase(products, SHOWCASE), [products]);
  const widest = useMemo(() => {
    const shown = new Set(recent.map(product => product.id));
    return products
      .filter(product => product.storeCount > 1 && spread(product) > 0 && !shown.has(product.id) && hasProfessionalProductPhoto(product))
      .sort((a, b) => spread(b) - spread(a))
      .slice(0, SPREAD);
  }, [products, recent]);
  const categories = useMemo(() => buildCategories(products), [products]);
  const stores = useMemo(() => [...catalog.stores].sort((a, b) => b.products - a.products).slice(0, 8), [catalog.stores]);
  const latest = useMemo(() => {
    const times = products.map(product => Date.parse(product.capturedAt)).filter(Number.isFinite);
    return times.length ? new Date(times.reduce((max, time) => Math.max(max, time), 0)) : null;
  }, [products]);

  const guest = useIsGuest();
  const productCount = catalog.metrics.products || products.length;
  const storeCount = catalog.stores.length;
  const locked = (index: number) => (guest && index >= FREE_OFFERS ? SIGNUP_HREF : undefined);

  return (
    <div className="pcs-page pcs-home">
      <SiteIntro />
      <ShopHeader />
      {syncFailed && !syncNoticeDismissed && (
        <div className="pcs-sync" role="status" aria-live="polite">
          <WifiOff aria-hidden="true" />
          <span>Não foi possível confirmar preços mais recentes agora. Mostrando o último catálogo salvo.</span>
          <button type="button" onClick={() => setLoadAttempt(value => value + 1)}>Tentar novamente</button>
          <button type="button" onClick={() => setSyncNoticeDismissed(true)} aria-label="Dispensar aviso"><X aria-hidden="true" /></button>
        </div>
      )}

      <main id="conteudo-principal">
        <section className="pcs-lead" aria-labelledby="pcs-lead-title">
          <div className="pcs-wrap">
            <h1 id="pcs-lead-title">Quanto custa em Feijó <mark>hoje?</mark></h1>
            <p>
              Compare {productCount ? <strong>{integer.format(productCount)} produtos</strong> : "os produtos"} de {storeCount ? <strong>{integer.format(storeCount)} lojas</strong> : "todas as lojas"} antes de sair de casa.
              {latest && <span> Atualizado em {latest.toLocaleDateString("pt-BR", { day: "numeric", month: "long", timeZone: "America/Rio_Branco" })}.</span>}
            </p>
          </div>
        </section>

        {categories.length > 0 && (
          <nav className="pcs-wrap pcs-cats" aria-label="Categorias">
            <ul>
              {categories.map(tile => (
                <li key={tile.label}>
                  <Link to={`/buscar?categoria=${encodeURIComponent(tile.label)}`}><CategoryMark tile={tile} /><span>{tile.label}</span></Link>
                </li>
              ))}
              <li><Link className="pcs-cats__all" to="/explorar"><span className="pcs-photo"><ArrowRight aria-hidden="true" /></span><span>Ver todas</span></Link></li>
            </ul>
          </nav>
        )}

        <section className="pcs-wrap pcs-section" aria-labelledby="pcs-recent-title">
          <header>
            <div><h2 id="pcs-recent-title">Novidades e preços atualizados</h2><p>O que entrou ou mudou de preço por último aparece primeiro.</p></div>
            <Link to="/buscar">Ver todos <ArrowRight aria-hidden="true" /></Link>
          </header>
          {loading && !recent.length
            ? <div className="pcs-grid" aria-busy="true">{Array.from({ length: 8 }, (_, index) => <ProductCardSkeleton key={index} />)}</div>
            : recent.length
              ? <div className="pcs-grid">{recent.map((product, index) => <ProductCard key={product.id} product={product} lockedTo={locked(index)} eager={index < 6} />)}</div>
              : <p className="pcs-empty">Os preços estão sendo atualizados. <Link to="/buscar">Pesquise o catálogo completo</Link>.</p>}
          {guest && recent.length > FREE_OFFERS && (
            <p className="pcs-gate"><Lock aria-hidden="true" /> <span>Crie sua conta grátis para ver todos os preços e comparar as lojas.</span> <Link className="pcs-btn" to={SIGNUP_HREF}>Criar conta grátis</Link> <Link to="/login?redirect=%2F">Já tenho conta</Link></p>
          )}
        </section>

        {widest.length > 0 && (
          <section className="pcs-wrap pcs-section" aria-labelledby="pcs-spread-title">
            <header>
              <div><h2 id="pcs-spread-title">Onde pesquisar vale mais a pena</h2><p>O mesmo produto com a maior diferença de preço entre as lojas.</p></div>
              <Link to="/buscar?ordem=stores">Ver mais <ArrowRight aria-hidden="true" /></Link>
            </header>
            <div className="pcs-shelf">
              {widest.map((product, index) => <ProductCard key={product.id} product={product} lockedTo={locked(index)} />)}
            </div>
          </section>
        )}

        <RecentUpdates products={products} stores={catalog.stores} />

        {stores.length > 0 && (
          <section className="pcs-wrap pcs-section" aria-labelledby="pcs-stores-title">
            <header>
              <div><h2 id="pcs-stores-title">Lojas de Feijó</h2><p>{integer.format(storeCount)} estabelecimentos com preços publicados.</p></div>
              <Link to="/estabelecimentos">Ver todas <ArrowRight aria-hidden="true" /></Link>
            </header>
            <ul className="pcs-stores">
              {stores.slice(0, guest ? FREE_STORES : stores.length).map(store => (
                <li key={store.id}>
                  <Link className="pcs-store" to={`/estabelecimento/${store.slug}`}>
                    <StoreMark store={store} />
                    <span><strong>{readableName(store.name)}</strong><small>{store.neighborhood || "Feijó"}, {integer.format(store.products)} produtos</small></span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="pcs-basket" aria-labelledby="pcs-basket-title">
          <div className="pcs-wrap">
            <div>
              <h2 id="pcs-basket-title">Sua lista inteira, no mercado mais barato.</h2>
              <p>Monte a lista de compras e a Cesta Inteligente calcula em qual loja o total sai menor, ou como dividir entre duas para economizar mais.</p>
            </div>
            <div className="pcs-basket__actions">
              <Link className="pcs-btn" to="/cesta-inteligente"><Sparkles aria-hidden="true" /> Usar a Cesta Inteligente</Link>
              <Link className="pcs-btn pcs-btn--quiet" to="/cesta"><ListChecks aria-hidden="true" /> Montar minha lista</Link>
            </div>
          </div>
        </section>

        <div className="pcs-wrap pcs-more">
          <ShoppingListPromo guest={guest} />
          <ShareReceiptsBanner />
          <section className="pcs-note" aria-labelledby="pcs-merchant-title">
            <div>
              <BadgeCheck aria-hidden="true" />
              <div>
                <h2 id="pcs-merchant-title">Tem um comércio em Feijó?</h2>
                <p>Publique seus preços e ofertas e seja encontrado por quem já está decidindo onde comprar.</p>
              </div>
            </div>
            <Link className="pcs-btn pcs-btn--quiet" to="/cadastro-lojista">Cadastrar minha loja <ArrowRight aria-hidden="true" /></Link>
          </section>
          <section className="pcs-note pcs-qr" aria-labelledby="pcs-qr-title">
            <div>
              <img src="/qr-precocerto.svg" alt="QR Code com o endereço www.precocerto.live" width="96" height="96" loading="lazy" decoding="async" />
              <div>
                <h2 id="pcs-qr-title">Leve o PreçoCerto no bolso</h2>
                <p>Aponte a câmera do celular para abrir o site e consultar os preços de Feijó.</p>
              </div>
            </div>
          </section>
        </div>
      </main>
      <PublicFooter />
      <AppDock current="home" />
    </div>
  );
}
