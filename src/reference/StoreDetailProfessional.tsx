import marketsHeroPhoto from "../assets/sectors-2026/store-aisle.webp";
import butchersHeroPhoto from "../assets/sectors-2026/sector-butchers-v3.jpg";
import bakeryHeroPhoto from "../assets/sectors-2026/sector-bakery-v3.jpg";
import foodHeroPhoto from "../assets/sectors-2026/sector-food-v3.jpg";
import pharmacyHeroPhoto from "../assets/sectors-2026/sector-pharmacies-v3.jpg";
import booksHeroPhoto from "../assets/sectors-2026/sector-books-v3.jpg";
import servicesHeroPhoto from "../assets/sectors-2026/sector-services-v3.jpg";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { AlertTriangle, ArrowRight, ChevronDown, ChevronLeft, ChevronRight, Clock3, Heart, Home, LayoutGrid, Lock, MapPin, MessageCircle, PackageSearch, Search, ShieldCheck, Store, X } from "lucide-react";
import { categoryVisual } from "../components/catalog/CategoryPlaceholder";
import { hasProfessionalProductPhoto } from "../data/productImageResolver";
import { fetchCatalog } from "../data/remoteCatalog";
import type { CatalogPayload, Product } from "../data/catalog";
import { useIsGuest } from "../shop/useIsGuest";
import { getStoreLogoUrl } from "../data/storeLogos";
import { groupForStore } from "../data/businessTaxonomy";
import { marketplaceSectors } from "./MarketplaceSectors";
import { AppDock, PublicFooter } from "./PublicChrome";
import { shopSearch } from "../lib/shopSearch";
import { ProductCard, ProductCardSkeleton } from "../shop/ProductCard";
import { ProductPhoto } from "../shop/ProductPhoto";
import { ShopHeader } from "../shop/ShopHeader";
import { useStoreFavorites } from "../features/favorites/StoreFavoritesProvider";
import { priceChange, priceKept } from "../lib/priceChange";
import { CatalogViewToggle, useCatalogView } from "../components/catalog/CatalogViewToggle";
import { humanizeCategory, properCaseIfShouting, whatsappHref } from "./storeDisplayFormat";
import { categoryKey, dedupeCategories, formatCategoryLabel } from "../lib/categoryLabels";
import "../shop/home.css";
import "../shop/results.css";
import "../shop/motion.css";
import "../shop/store.css";

// Ordem "atualização": alterados, depois mantidos, depois o resto.
const updateRank = (product: { minPrice: number; previousPrice?: number; capturedAt: string }) =>
  priceChange(product.minPrice, product.previousPrice, product.capturedAt) ? 0 : priceKept(product.minPrice, product.previousPrice, product.capturedAt) ? 1 : 2;

const integer = new Intl.NumberFormat("pt-BR");
const FREE_PREVIEW_LIMIT = 4;
const PAGE_SIZE = 24;
const SHELF_SIZE = 12;
const SHELVES = 8;


// Cada setor recebe um hero próprio: mercados mantêm a fotografia real do
// comércio, e os demais (farmácia, padaria, cultura, serviços) — sem fotos
// próprias no acervo — ganham um cartão com a cor e o ícone do setor, para
// não repetir uma imagem de supermercado num perfil que não é um mercado.
// A categoria do estabelecimento vem da taxonomia única (businessTaxonomy):
// ela junta o tipo gravado no cadastro com o que o próprio nome revela
// ("Açougue do João", "Panificadora Central"). Antes, qualquer tipo não
// reconhecido virava "mercado" por padrão — e era por isso que açougue,
// padaria e lanchonete apareciam com a foto e o rótulo de supermercado.
function sectorForStore(store: { kind?: string | null; name?: string | null }) {
  const group = groupForStore(store);
  return marketplaceSectors.find(sector => sector.id === group.id) || marketplaceSectors[0];
}

// Um hero por setor, adequado ao tipo de comércio: fotografia real, sem
// texto embutido, uma por setor.
//
// Os arquivos apontados aqui nunca existiram no repositório (404 silencioso
// — o navegador só descartava a imagem e mostrava a cor sólida de fundo por
// baixo). Além disso açougue e lanchonete não tinham entrada nenhuma neste
// mapa, então caíam sem nenhum hero.
const SECTOR_BACKDROPS: Record<string, string> = {
  markets: marketsHeroPhoto,
  pharmacies: pharmacyHeroPhoto,
  bakery: bakeryHeroPhoto,
  books: booksHeroPhoto,
  services: servicesHeroPhoto,
  butchers: butchersHeroPhoto,
  food: foodHeroPhoto,
  other: servicesHeroPhoto,
};

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
}



export function StoreDetailProfessional() {
  const { identifier = "" } = useParams();
  const location = useLocation();
  const { isStoreFavorite, toggleStoreFavorite } = useStoreFavorites();
  const isGuest = useIsGuest();
  const [catalog, setCatalog] = useState<CatalogPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todos");
  const [sort, setSort] = useState<"name" | "price-asc" | "price-desc" | "changed">("price-asc");
  const [browseAll, setBrowseAll] = useState(false);
  const [page, setPage] = useState(1);
  const [logoFailed, setLogoFailed] = useState(false);
  const catalogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let active = true;
    // Reaproveita o catálogo já em cache (60s) sempre que possível — a Home,
    // a busca e os favoritos já carregam esse mesmo catálogo antes do
    // usuário chegar aqui, então forçar uma nova consulta completa ao banco
    // a cada clique em um estabelecimento é o que fazia esta página demorar
    // e mostrar "Carregando…" por vários segundos sem necessidade.
    fetchCatalog()
      .then(data => { if (active) setCatalog(data); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  /* Resolve por id, pelo slug publicado e tambem pelo slug derivado do nome:
     enderecos antigos, montados a partir do nome antes de o app passar a usar
     a coluna `slug`, continuam abrindo a loja certa em vez de cair no 404. */
  const store = useMemo(() => {
    const wanted = identifier.trim().toLowerCase();
    if (!wanted) return undefined;
    const fromName = (value: string) => value
      .normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return catalog?.stores.find(item =>
      String(item.id).toLowerCase() === wanted
      || (item.slug || "").toLowerCase() === wanted
      || fromName(item.name || "") === wanted);
  }, [catalog, identifier]);

  // Assim como no produto, SeoRouteManager cai num título genérico
  // ("Estabelecimento | PreçoCerto") para /estabelecimento/:id — aqui
  // sobrescrevemos com o nome real assim que o catálogo carrega.
  useEffect(() => {
    if (!store) return;
    const title = `${store.name} | PreçoCerto`;
    const description = `Catálogo e preços de ${store.name}${store.neighborhood ? ` (${store.neighborhood})` : ""} em Feijó (AC), para comparar antes de comprar.`;
    document.title = title;
    const setMeta = (selector: string, attr: "name" | "property", key: string, content: string) => {
      let el = document.head.querySelector<HTMLMetaElement>(selector);
      if (!el) { el = document.createElement("meta"); el.setAttribute(attr, key); document.head.appendChild(el); }
      el.setAttribute("content", content);
    };
    setMeta('meta[name="description"]', "name", "description", description);
    setMeta('meta[property="og:title"]', "property", "og:title", title);
    setMeta('meta[property="og:description"]', "property", "og:description", description);
    setMeta('meta[name="twitter:title"]', "name", "twitter:title", title);
    setMeta('meta[name="twitter:description"]', "name", "twitter:description", description);
  }, [store]);

  const allProducts = useMemo(() => {
    if (!catalog || !store) return [];
    // Na página da loja o preço mostrado é o DESTA loja, não o menor da cidade.
    return catalog.products.flatMap(item => {
      const own = item.offers?.find(offer => String(offer.establishmentId) === String(store.id));
      // Preço anterior e promoção também são os desta loja: antes o anterior
      // vinha da loja mais barata e a alteração daqui não aparecia.
      if (own) return [{ ...item, minPrice: own.value, capturedAt: own.capturedAt || item.capturedAt, previousPrice: own.previousPrice, promo: own.promo }];
      return String(item.establishmentId) === String(store.id) ? [item] : [];
    });
  }, [catalog, store]);

  // Data da coleta de preço mais recente entre os produtos da loja — o que
  // realmente responde "quando isso foi conferido", em vez do selo genérico
  // "catálogo verificado" sem nenhuma data por trás.
  const lastUpdatedLabel = useMemo(() => {
    const stamps = allProducts.map(product => product.capturedAt).filter(Boolean) as string[];
    const latest = stamps.length ? stamps.reduce((max, value) => value > max ? value : max) : catalog?.updatedAt;
    const date = latest ? new Date(latest) : null;
    return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString("pt-BR", { day: "numeric", month: "long", timeZone: "America/Rio_Branco" }) : null;
  }, [allProducts, catalog]);

  const changedCount = useMemo(() => allProducts.filter(product => priceChange(product.minPrice, product.previousPrice, product.capturedAt)).length, [allProducts]);
  const keptCount = useMemo(() => allProducts.filter(product => priceKept(product.minPrice, product.previousPrice, product.capturedAt)).length, [allProducts]);

  // Corredores: cada categoria com a contagem, a foto de um item e, na
  // vitrine, os produtos conferidos por último, do menor para o maior preço.
  const aisles = useMemo(() => {
    const groups = new Map<string, { key: string; label: string; products: Product[] }>();
    for (const product of allProducts) {
      const key = categoryKey(product.category);
      if (!key) continue;
      const group = groups.get(key) ?? { key, label: humanizeCategory(formatCategoryLabel(product.category)), products: [] };
      group.products.push(product);
      groups.set(key, group);
    }
    const other = (key: string) => (key === "outros" ? 1 : 0);
    return [...groups.values()]
      .sort((a, b) => other(a.key) - other(b.key) || b.products.length - a.products.length)
      .map(group => {
        const ranked = [...group.products].sort((a, b) =>
          Number(hasProfessionalProductPhoto(b)) - Number(hasProfessionalProductPhoto(a)) || (Date.parse(b.capturedAt) || 0) - (Date.parse(a.capturedAt) || 0));
        return { ...group, cover: ranked.find(hasProfessionalProductPhoto), shelf: ranked.slice(0, SHELF_SIZE).sort((a, b) => a.minPrice - b.minPrice) };
      });
  }, [allProducts]);

  const [catalogView, setCatalogView] = useCatalogView();
  const categories = useMemo(() => ["Todos", ...dedupeCategories(allProducts.map(product => product.category))], [allProducts]);

  // Um mercado que também tem açougue interno aparece no diretório de
  // Açougues (ver sectorCatalog.ts), mas o link de lá levava ao catálogo
  // inteiro da loja — misturando carnes com todo o resto. Quem chega por
  // ?categoria=<slug> já cai com o filtro de categoria aplicado, vendo só a
  // vitrine daquele nicho, como se fosse um açougue à parte.
  useEffect(() => {
    const wanted = new URLSearchParams(location.search).get("categoria");
    if (!wanted) return;
    const match = categories.find(item => categoryKey(item) === categoryKey(wanted));
    if (match) setCategory(match);
  }, [location.search, categories]);

  const filteredProducts = useMemo(() => {
    // Mesma busca do cabeçalho: entende acento, medida e erro de digitação.
    const found = query.trim() ? shopSearch(allProducts, query).items : allProducts;
    const filtered = found.filter(product => category === "Todos" || categoryKey(product.category) === categoryKey(category));
    return [...filtered].sort((a, b) => {
      if (sort === "price-asc") return a.minPrice - b.minPrice || a.name.localeCompare(b.name, "pt-BR");
      if (sort === "price-desc") return b.minPrice - a.minPrice || a.name.localeCompare(b.name, "pt-BR");
      if (sort === "changed") return updateRank(a) - updateRank(b) || a.name.localeCompare(b.name, "pt-BR");
      return a.name.localeCompare(b.name, "pt-BR");
    });
  }, [allProducts, query, category, sort]);

  const pageCount = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const visibleProducts = useMemo(() => filteredProducts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE), [filteredProducts, safePage]);
  useEffect(() => setPage(1), [query, category, sort]);
  useEffect(() => { if (page > pageCount) setPage(pageCount); }, [page, pageCount]);
  const shownProducts = isGuest ? visibleProducts.slice(0, FREE_PREVIEW_LIMIT) : visibleProducts;
  const teaserProducts = isGuest ? visibleProducts.slice(FREE_PREVIEW_LIMIT, FREE_PREVIEW_LIMIT + 4) : [];
  const lockedTotal = isGuest ? Math.max(0, filteredProducts.length - FREE_PREVIEW_LIMIT) : 0;
  const signupHref = `/cadastro?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`;
  const loginHref = `/login?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`;

  const pickCategory = (value: string) => {
    setCategory(value);
    setQuery("");
    setBrowseAll(false);
    catalogRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };
  const goToPage = (value: number) => {
    setPage(value);
    catalogRef.current?.scrollIntoView({ block: "start" });
  };

  if (loading) return (
    <div className="pcs-page pcs-shop">
      <ShopHeader back />
      <main id="conteudo-principal" role="status" aria-live="polite">
        <span className="pcs-shop__sr">Carregando estabelecimento…</span>
        <div className="pcs-shop__head" />
        <div className="pcs-wrap pcs-shop__loading"><div className="pcs-grid" data-view="compact">{Array.from({ length: 12 }, (_, index) => <ProductCardSkeleton key={index} />)}</div></div>
      </main>
    </div>
  );
  if (!store || !catalog) return (
    <div className="pcs-page pcs-shop">
      <ShopHeader back />
      <main id="conteudo-principal" className="pcs-wrap pcs-nothing">
        <Store aria-hidden="true" />
        <h2>Estabelecimento não encontrado</h2>
        <p>Este endereço não corresponde a uma loja ativa no catálogo.</p>
        <Link className="pcs-btn" to="/estabelecimentos"><Home aria-hidden="true" /> Ver todas as lojas</Link>
      </main>
      <PublicFooter />
      <AppDock current="stores" />
    </div>
  );

  const startResult = filteredProducts.length ? (safePage - 1) * PAGE_SIZE + 1 : 0;
  const endResult = Math.min(safePage * PAGE_SIZE, filteredProducts.length);
  const logoUrl = getStoreLogoUrl(store.name);
  const showLogo = logoUrl && !logoFailed;
  const sector = sectorForStore(store);
  const SectorIcon = sector.icon;
  const backdrop = SECTOR_BACKDROPS[sector.id] || marketsHeroPhoto;
  const neighborhood = store.neighborhood && store.neighborhood !== "—" ? store.neighborhood : "";
  // Todos os estabelecimentos são de Feijó-AC, CEP 69960-000: incluir isso
  // sempre na busca do mapa evita que o Google Maps resolva o nome da loja
  // para outro lugar do Brasil. O endereço cadastrado, quando existe, é mais
  // preciso que nome + bairro.
  const mapsQuery = encodeURIComponent(store.address
    ? `${store.address}, Feijó - AC, 69960-000, Brasil`
    : `${store.name}, ${neighborhood ? `${neighborhood}, ` : ""}Feijó - AC, 69960-000, Brasil`);
  const mapsHref = `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;
  const hasWhatsapp = Boolean(store.whatsapp && store.whatsapp.replace(/\D/g, "").length >= 10);
  const displayName = properCaseIfShouting(store.name);
  const favorite = isStoreFavorite(store.id);
  const filtering = Boolean(query.trim()) || category !== "Todos";
  // Loja pequena não precisa de prateleiras: mostra a lista inteira de uma vez.
  const showShelves = !filtering && !browseAll && aisles.length > 2 && allProducts.length > PAGE_SIZE;
  const activeAisle = category === "Todos" ? "" : categoryKey(category);
  const listTitle = query.trim() ? `Resultados para “${query.trim()}”` : category === "Todos" ? "Todos os produtos" : humanizeCategory(category);

  return <div className="pcs-page pcs-shop">
    <ShopHeader back />
    <main id="conteudo-principal">
      <section className="pcs-shop__head" aria-labelledby="store-title">
        <img className="pcs-shop__photo" src={backdrop} alt="" fetchPriority="high" decoding="async" />
        <div className="pcs-wrap">
          <span className="pcs-shop__logo">
            {showLogo
              ? <img src={logoUrl} alt={`Logomarca ${store.name}`} width="92" height="92" onError={() => setLogoFailed(true)} />
              : <SectorIcon aria-hidden="true" />}
          </span>
          <div className="pcs-shop__id">
            <h1 id="store-title">{displayName}</h1>
            <p><strong>{integer.format(allProducts.length || store.products)} produtos</strong>{lastUpdatedLabel && <>, preços de {lastUpdatedLabel}</>}</p>
            <p className="pcs-shop__place"><MapPin aria-hidden="true" /> {store.address || `${neighborhood ? `${neighborhood}, ` : ""}Feijó, Acre`}</p>
            {store.openingHours && <p className="pcs-shop__place"><Clock3 aria-hidden="true" /> {store.openingHours}</p>}
          </div>
          <div className="pcs-shop__actions">
            {hasWhatsapp && <a className="pcs-btn" href={whatsappHref(store.whatsapp as string, `Olá! Vi o catálogo de ${store.name} no PreçoCerto e queria falar sobre um produto.`)} target="_blank" rel="noreferrer"><MessageCircle aria-hidden="true" /> WhatsApp</a>}
            <a className="pcs-btn pcs-btn--quiet" href={mapsHref} target="_blank" rel="noreferrer"><MapPin aria-hidden="true" /> Como chegar</a>
            <button type="button" className={`pcs-shop__fav${favorite ? " is-on" : ""}`} onClick={() => void toggleStoreFavorite(store.id, `${location.pathname}${location.search}`)}
              aria-pressed={favorite} aria-label={favorite ? `Remover ${store.name} dos favoritos` : `Favoritar ${store.name}`}>
              <Heart aria-hidden="true" fill={favorite ? "currentColor" : "none"} />
            </button>
          </div>
        </div>
      </section>

      {sector.id === "pharmacies" && <p className="pcs-wrap pcs-shop__alert"><AlertTriangle aria-hidden="true" /> <span>Preços e disponibilidade são informativos. Medicamentos exigem orientação farmacêutica e, quando indicado por lei, receita.</span></p>}

      <div className="pcs-wrap pcs-shop__body">
        {aisles.length > 1 && <nav className="pcs-aisles" aria-label="Categorias da loja">
          <h2>Categorias</h2>
          <ul>
            <li><button type="button" aria-pressed={!activeAisle} onClick={() => pickCategory("Todos")}>
              <span className="pcs-photo pcs-aisles__all"><LayoutGrid aria-hidden="true" /></span><span>Todas</span><small>{integer.format(allProducts.length)}</small>
            </button></li>
            {aisles.map(aisle => {
              const { Icon } = categoryVisual(aisle.products[0].category);
              return <li key={aisle.key}><button type="button" aria-pressed={activeAisle === aisle.key} onClick={() => pickCategory(aisle.products[0].category)}>
                {aisle.cover ? <ProductPhoto product={aisle.cover} /> : <span className="pcs-photo"><span className="pcs-photo__none"><Icon aria-hidden="true" /></span></span>}
                <span>{aisle.label}</span><small>{integer.format(aisle.products.length)}</small>
              </button></li>;
            })}
          </ul>
        </nav>}

        <section className="pcs-shop__catalog" ref={catalogRef} aria-label="Produtos da loja">
          <div className="pcs-shop__tools">
            <label className="pcs-shop__search">
              <Search aria-hidden="true" />
              <input value={query} onChange={event => setQuery(event.target.value)} placeholder={`Buscar em ${displayName}`} aria-label={`Buscar produtos em ${displayName}`} enterKeyHint="search" />
              {query && <button type="button" onClick={() => setQuery("")} aria-label="Limpar busca"><X aria-hidden="true" /></button>}
            </label>
            {!showShelves && <label className="pcs-sort">
              <select value={sort} onChange={event => setSort(event.target.value as typeof sort)} aria-label="Ordenar produtos">
                <option value="price-asc">Menor preço</option><option value="price-desc">Maior preço</option><option value="name">Nome, de A a Z</option>
                {(changedCount > 0 || keptCount > 0) && <option value="changed">Preços atualizados</option>}
              </select><ChevronDown aria-hidden="true" />
            </label>}
            {!showShelves && <CatalogViewToggle value={catalogView} onChange={setCatalogView} />}
          </div>

          {showShelves ? <>
            {aisles.slice(0, SHELVES).map(aisle => <section className="pcs-section" key={aisle.key} aria-labelledby={`aisle-${aisle.key}`}>
              <header>
                <h2 id={`aisle-${aisle.key}`}>{aisle.label}</h2>
                <button type="button" onClick={() => pickCategory(aisle.products[0].category)}>Ver {aisle.products.length > SHELF_SIZE ? `os ${integer.format(aisle.products.length)}` : "todos"} <ArrowRight aria-hidden="true" /></button>
              </header>
              <div className="pcs-shelf">
                {aisle.shelf.map((product, index) => <ProductCard key={product.id} product={product} atStore={store.id} lockedTo={isGuest && index >= FREE_PREVIEW_LIMIT ? signupHref : undefined} />)}
              </div>
            </section>)}
            <button type="button" className="pcs-btn pcs-shop__more" onClick={() => { setBrowseAll(true); catalogRef.current?.scrollIntoView({ block: "start" }); }}>Ver todos os {integer.format(allProducts.length)} produtos</button>
          </> : <>
            <header className="pcs-shop__list">
              <h2>{listTitle}</h2>
              <p role="status">{integer.format(filteredProducts.length)} {filteredProducts.length === 1 ? "produto" : "produtos"}</p>
              {(filtering || browseAll) && aisles.length > 1 && <button type="button" onClick={() => { setQuery(""); pickCategory("Todos"); }}>Voltar às categorias</button>}
            </header>
            {visibleProducts.length ? <div className="pcs-grid" data-view={catalogView}>
              {shownProducts.map((product, index) => <ProductCard key={product.id} product={product} atStore={store.id} eager={index < 6} />)}
              {teaserProducts.map(product => <ProductCard key={product.id} product={product} atStore={store.id} lockedTo={signupHref} />)}
            </div> : <div className="pcs-nothing"><PackageSearch aria-hidden="true" /><h2>Nenhum produto encontrado</h2><p>Tente outro nome ou veja todas as categorias da loja.</p><button type="button" className="pcs-btn" onClick={() => { setQuery(""); setCategory("Todos"); }}>Ver todos os produtos</button></div>}
          </>}

          {isGuest && lockedTotal > 0
            ? <p className="pcs-gate"><Lock aria-hidden="true" /> <span>Crie sua conta grátis para ver todos os preços desta loja.</span> <Link className="pcs-btn" to={signupHref}>Criar conta grátis</Link> <Link to={loginHref}>Já tenho conta</Link></p>
            : !showShelves && pageCount > 1 && <nav className="pcs-pages" aria-label="Páginas do catálogo">
              <span>{startResult} a {endResult} de {integer.format(filteredProducts.length)}</span>
              <div>
                <button type="button" disabled={safePage === 1} onClick={() => goToPage(safePage - 1)} aria-label="Página anterior"><ChevronLeft aria-hidden="true" /></button>
                {Array.from({ length: pageCount }, (_, index) => index + 1).filter(number => number === 1 || number === pageCount || Math.abs(number - safePage) <= 1).map((number, index, list) => [
                  index > 0 && number - list[index - 1] > 1 ? <i key={`gap-${number}`}>…</i> : null,
                  <button type="button" key={number} aria-current={number === safePage ? "page" : undefined} onClick={() => goToPage(number)}>{number}</button>,
                ])}
                <button type="button" disabled={safePage === pageCount} onClick={() => goToPage(safePage + 1)} aria-label="Próxima página"><ChevronRight aria-hidden="true" /></button>
              </div>
            </nav>}

          <p className="pcs-shop__note"><ShieldCheck aria-hidden="true" /> <span>Preços informativos, sem venda direta. Este não é um canal oficial da loja: confirme estoque e valor no estabelecimento.</span></p>
        </section>
      </div>
    </main>
    <PublicFooter />
    <AppDock current="stores" />
  </div>;
}
