import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { formatCategoryLabel } from "../lib/categoryLabels";
import {
  ArrowLeft, ArrowRight, ArrowUpRight, BadgeCheck, CalendarDays, ChevronRight, Factory, Heart, History, Home,
  Info, Layers3, MapPin, Minus, Package, PackageSearch, PiggyBank, Plus, RadioTower, RefreshCw,
  Share2, ShieldCheck, ShoppingBasket, Sparkles, Store, Tag, TrendingDown, TrendingUp, X, ZoomIn,
} from "lucide-react";
import { fetchCatalog } from "../data/remoteCatalog";
import type { CatalogPayload, Product } from "../data/catalog";
import { useFavorites } from "../features/favorites/FavoritesProvider";
import { supabase } from "../lib/supabase";
import { addToBasketWithAuthGuard, type BasketEntry, readBasket, writeBasket } from "../lib/basket";
import { resolveProductImage } from "../data/productImageResolver";
import { CategoryPlaceholder } from "../components/catalog/CategoryPlaceholder";
import { getCachedAvailability, useProductOnlineSales } from "../lib/onlineSalesAvailability";
import { trackProductView } from "../lib/analytics";
import { buildComparableOffers, findComparableProducts, type ComparableOffer } from "../lib/productSearch";
import { ProductThumb } from "../components/catalog/ProductThumb";
import { PriceChangeBadge } from "../components/catalog/PriceChangeBadge";
import { StoreNameLink } from "../components/catalog/StoreNameLink";
import { PriceStatus } from "../components/home/ProductQuickModal";
import { PublicFooter, PublicHeader } from "./PublicChrome";
import "./ProductDetailLive2026.css";
import { CatalogDateTag } from "../components/catalog/UpdatedTag";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

function cleanValue(value?: string | null, fallback = "Não informado") {
  const text = (value || "").trim();
  if (!text || text === "-" || text === "—" || text.toLocaleLowerCase("pt-BR") === "não identificada") return fallback;
  return text;
}

function formatDate(value?: string) {
  if (!value) return "Verificado recentemente";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Verificado recentemente";
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
}

const formatClock = (date: Date) =>
  new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(date);

/**
 * Tela de produto compacta, com faixa hero, comparação de preços em tempo real
 * (assinatura Realtime na tabela `prices`) e um único rodapé institucional.
 */
export function ProductDetailLive2026() {
  const { identifier = "" } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isFavorite, toggleFavorite } = useFavorites();

  const [catalog, setCatalog] = useState<CatalogPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [basket, setBasket] = useState<BasketEntry[]>([]);
  const [message, setMessage] = useState("");
  const [extra, setExtra] = useState({ manufacturer: "", barcode: "" });
  const [liveAt, setLiveAt] = useState<Date | null>(null);
  const [syncing, setSyncing] = useState(false);
  const refreshTimer = useRef<number | null>(null);
  const primaryActionRef = useRef<HTMLButtonElement | null>(null);
  const [showMobileBar, setShowMobileBar] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState("50% 50%");
  const [imageFailed, setImageFailed] = useState(false);
  const [historyPeriod, setHistoryPeriod] = useState<"all" | "30" | "90" | "180">("all");
  const [activeHistory, setActiveHistory] = useState<number | null>(null);
  const [historyStore, setHistoryStore] = useState<string>("");
  const offerParam = searchParams.get("oferta");
  useEffect(() => { setHistoryStore(""); setActiveHistory(null); }, [offerParam, identifier]);

  const loadCatalog = useCallback(async (force = false) => {
    if (force) setSyncing(true);
    try {
      const data = await fetchCatalog("", { force });
      setCatalog(data);
      if (force) setLiveAt(new Date());
    } finally {
      setSyncing(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog(false);
    setBasket(readBasket());
    const sync = () => setBasket(readBasket());
    window.addEventListener("pc:basket-changed", sync);
    return () => window.removeEventListener("pc:basket-changed", sync);
  }, [loadCatalog]);

  /**
   * Tempo real: qualquer alteração de preço no banco recarrega o catálogo com
   * `force`, invalidando o cache. O debounce evita rajadas quando o painel
   * administrativo grava vários preços em sequência.
   */
  useEffect(() => {
    if (!supabase) return;
    const channel = supabase
      .channel("pdl-live-prices")
      .on("postgres_changes", { event: "*", schema: "public", table: "prices" }, () => {
        if (refreshTimer.current) window.clearTimeout(refreshTimer.current);
        refreshTimer.current = window.setTimeout(() => void loadCatalog(true), 5 * 60_000); // egress: reler o catálogo inteiro a cada alteração de preço custa caro
      })
      .subscribe();
    return () => {
      if (refreshTimer.current) window.clearTimeout(refreshTimer.current);
      void supabase?.removeChannel(channel);
    };
  }, [loadCatalog]);

  const product = useMemo(
    () => catalog?.products.find(item => String(item.id) === identifier || item.slug === identifier),
    [catalog, identifier],
  );

  // Só usado para garantir que o mapa de disponibilidade carregue nesta
  // página; a leitura de fato usa getCachedAvailability com o estabelecimento
  // realmente exibido (que muda conforme a oferta selecionada abaixo).
  useProductOnlineSales(product?.id ?? "", product?.establishmentId ?? "", product?.establishmentSlug);

  /**
   * A barra fixa de preço no mobile só faz sentido depois que o botão
   * "Adicionar à lista" do hero sai da tela — mostrar as duas ao mesmo tempo
   * (o que acontecia antes, sempre visível) duplicava preço e CTA na
   * primeira dobra e passava a impressão de tela bagunçada.
   */
  useEffect(() => {
    const target = primaryActionRef.current;
    if (!target) return;
    if (typeof IntersectionObserver === "undefined") {
      setShowMobileBar(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setShowMobileBar(!entry.isIntersecting),
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [loading, product?.id]);

  useEffect(() => {
    if (!zoomOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setZoomOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomOpen]);

  useEffect(() => {
    if (!product?.slug || !identifier || identifier === product.slug) return;
    navigate(`/produto/${product.slug}`, { replace: true });
  }, [identifier, navigate, product?.slug]);

  // Alimenta "produtos mais buscados": conta a visualização uma vez por
  // produto resolvido, independente de o visitante estar logado ou não.
  useEffect(() => {
    if (product?.id) trackProductView(String(product.id));
  }, [product?.id]);

  // SeoRouteManager só conhece rotas estáticas e cai num título genérico
  // ("Produto | PreçoCerto") para /produto/:id — aqui sobrescrevemos com o
  // nome real assim que o catálogo carrega, já que esse efeito roda depois.
  useEffect(() => {
    if (!product) return;
    const title = `${product.name} | PreçoCerto`;
    const description = `Compare o preço de ${product.name} entre estabelecimentos de Feijó (AC) a partir de ${brl.format(product.minPrice)}.`;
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
  }, [product]);

  useEffect(() => {
    if (!product || !supabase) return;
    let active = true;
    void supabase.from("products").select("manufacturer, barcode").eq("id", String(product.id)).maybeSingle()
      .then(({ data, error }) => {
        if (!active || error || !data) return;
        const row = data as { manufacturer?: string | null; barcode?: string | null };
        setExtra({ manufacturer: cleanValue(row.manufacturer, ""), barcode: cleanValue(row.barcode, "") });
      });
    return () => { active = false; };
  }, [product]);

  const comparison = useMemo(
    () => (!product || !catalog ? [] : buildComparableOffers(catalog.products, product)),
    [catalog, product],
  );

  /** Uma linha por estabelecimento, sempre com o menor preço equivalente da loja. */
  const storeOffers = useMemo(() => {
    const cheapest = new Map<string, ComparableOffer>();
    comparison.forEach(offer => {
      if (!Number.isFinite(offer.value) || offer.value <= 0) return;
      const key = String(offer.establishmentId || offer.establishment);
      const current = cheapest.get(key);
      if (!current || offer.value < current.value) cheapest.set(key, offer);
    });
    return Array.from(cheapest.values()).sort((a, b) => a.value - b.value);
  }, [comparison]);

  const similar = useMemo(
    () => (!product || !catalog ? [] : findComparableProducts(catalog.products, product, 12)),
    [catalog, product],
  );

  /** A vitrine nunca fica com meia fileira vazia: depois dos similares
   *  equivalentes entram os menores preços da categoria (com foto primeiro)
   *  até completar a trilha. */
  const categoryPicks = useMemo(() => {
    if (!product || !catalog) return [];
    const similarIds = new Set(similar.map(item => String(item.id)));
    const seen = new Set<string>();
    return catalog.products
      .filter(item => item.category === product.category && String(item.id) !== String(product.id) && !similarIds.has(String(item.id)) && item.minPrice > 0)
      .sort((a, b) => Number(Boolean(resolveProductImage(b))) - Number(Boolean(resolveProductImage(a))) || a.minPrice - b.minPrice)
      .filter(item => { const key = item.name.toLocaleLowerCase("pt-BR"); if (seen.has(key)) return false; seen.add(key); return true; })
      .slice(0, 12);
  }, [catalog, product, similar]);

  const similarRail = [...similar, ...categoryPicks].slice(0, 12);

  const addToBasket = async (target: Product, qty = 1) => {
    const result = await addToBasketWithAuthGuard(target.id);
    if (result === "auth-required") return;
    if (qty > 1 || result === "exists") {
      const current = readBasket();
      writeBasket(current.map(item => item.productId === String(target.id) ? { ...item, quantity: qty } : item));
    }
    setBasket(readBasket());
    setMessage(result === "exists" ? "Lista atualizada com a quantidade escolhida." : "Produto adicionado à sua lista.");
    window.setTimeout(() => setMessage(""), 2200);
  };

  const shareProduct = async () => {
    if (!product) return;
    const url = window.location.href;
    const text = `${product.name} por ${brl.format(product.minPrice)} em Feijó — compare no Preço Certo`;
    try {
      if (navigator.share) { await navigator.share({ title: product.name, text, url }); return; }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setMessage("Link do produto copiado para compartilhar.");
    } catch {
      setMessage("Não foi possível compartilhar agora.");
    }
    window.setTimeout(() => setMessage(""), 2200);
  };

  if (loading) {
    return (
      <main className="pdl-skeleton" role="status" aria-live="polite">
        <span className="pdl-sr">Carregando produto…</span>
        <span className="pdl-skeleton__band" />
        <div className="pdl-skeleton__grid">
          <span className="pdl-skeleton__panel" />
          <span className="pdl-skeleton__panel" />
        </div>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="pdl-state">
        <PackageSearch aria-hidden="true" />
        <h1>Produto não encontrado</h1>
        <p>Este item pode ter sido atualizado ou removido do catálogo.</p>
        <Link to="/buscar">Voltar para a busca</Link>
      </main>
    );
  }

  const selectedId = searchParams.get("oferta");
  const selected = selectedId ? storeOffers.find(offer => String(offer.establishmentId) === selectedId) : undefined;
  const displayed = selected || storeOffers[0];
  const displayedProduct = displayed && catalog?.products.find(item => String(item.id) === String(displayed.productId));
  const price = displayed?.value ?? product.minPrice;
  const bestPrice = storeOffers[0]?.value ?? product.minPrice;
  const maxPrice = storeOffers.length ? storeOffers[storeOffers.length - 1].value : price;
  const average = storeOffers.length
    ? storeOffers.reduce((total, offer) => total + offer.value, 0) / storeOffers.length
    : price;
  const spread = storeOffers.length > 1 ? Math.max(0, maxPrice - bestPrice) : 0;
  const saveVsMax = spread;
  const saveVsAverage = Math.max(0, average - bestPrice);
  const single = storeOffers.length <= 1;
  const previous = Number(displayed?.previousPrice || displayedProduct?.previousPrice || 0);
  const dropped = previous > price ? previous - price : 0;
  const favorite = isFavorite(product.id);
  const basketTarget = displayedProduct || product;
  const inBasket = basket.some(item => item.productId === String(basketTarget.id));
  const storeHref = displayed
    ? `/estabelecimento/${displayed.establishmentSlug || displayed.establishmentId}`
    : "/estabelecimentos";
  const displayedEstablishmentId = displayed?.establishmentId ?? product.establishmentId;
  const onlineStore = getCachedAvailability(displayedEstablishmentId);
  const canBuyDisplayedOnline = Boolean(onlineStore?.serviceLive && onlineStore.activeProductIds.has(String(basketTarget.id)));
  const lastCheck = storeOffers.reduce<string | undefined>(
    (latest, offer) => (!latest || (offer.capturedAt && offer.capturedAt > latest) ? offer.capturedAt : latest),
    product.capturedAt,
  );
  const imageSource = imageFailed ? undefined : resolveProductImage(basketTarget);
  /**
   * Histórico por estabelecimento: o gráfico mostra uma loja por vez (a da
   * oferta aberta, ex. vindo da página da loja com ?oferta=), para a linha
   * representar a oscilação real do preço naquele lugar e não a mistura de
   * lojas diferentes. Inclui os cadastros equivalentes que formam as ofertas.
   */
  const historySource = (() => {
    const seen = new Set<string>();
    const all: NonNullable<Product["price_history"]> = [];
    [product, displayedProduct, ...storeOffers.map(offer => catalog?.products.find(item => String(item.id) === String(offer.productId)))]
      .forEach(item => {
        if (!item || seen.has(String(item.id))) return;
        seen.add(String(item.id));
        all.push(...(item.price_history || []));
      });
    return all.filter(point => Number.isFinite(point.value) && point.value > 0 && point.date);
  })();
  const historyStores = Array.from(historySource.reduce((map, point) => {
    const id = String(point.establishmentId || point.establishment || "");
    if (!id) return map;
    const entry = map.get(id) || { id, name: point.establishment || "Estabelecimento", count: 0 };
    entry.count += 1;
    map.set(id, entry);
    return map;
  }, new Map<string, { id: string; name: string; count: number }>()).values())
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "pt-BR"));
  const defaultHistoryStore = String(displayed?.establishmentId ?? product.establishmentId ?? "");
  const historyStoreId = [historyStore, defaultHistoryStore].find(id => id && historyStores.some(store => store.id === id))
    || historyStores[0]?.id || "";
  const historyStoreName = historyStores.find(store => store.id === historyStoreId)?.name
    || displayed?.establishment || product.establishment;
  const historyPoints = historySource
    .filter(point => !historyStoreId || String(point.establishmentId || point.establishment || "") === historyStoreId)
    .sort((a, b) => a.date.localeCompare(b.date) || Number(Boolean(b.previous)) - Number(Boolean(a.previous)))
    .filter((point, index, all) => index === 0 || point.date !== all[index - 1].date || point.value !== all[index - 1].value);
  /**
   * Outros produtos da loja vencedora: TODOS os produtos que ela vende
   * (oferta da loja em `offers`), não só os em que ela é a mais barata —
   * era esse filtro que deixava a seção com 3 cards e metade da janela
   * vazia. Mesma categoria primeiro, depois com foto e conferência
   * recente; o preço exibido é o preço naquela loja.
   */
  const winnerAll = (() => {
    if (!catalog || !storeOffers[0]) return [];
    const winnerId = String(storeOffers[0].establishmentId);
    const seen = new Set<string>([product.name.toLocaleLowerCase("pt-BR")]);
    return catalog.products
      .filter(item => String(item.id) !== String(product.id))
      .map(item => {
        const offer = item.offers?.find(entry => String(entry.establishmentId) === winnerId && entry.value > 0)
          || (String(item.establishmentId) === winnerId && item.minPrice > 0
            ? { value: item.minPrice, capturedAt: item.capturedAt, neighborhood: item.neighborhood }
            : undefined);
        return offer ? { item, value: offer.value, capturedAt: offer.capturedAt } : null;
      })
      .filter((entry): entry is { item: Product; value: number; capturedAt: string } => Boolean(entry))
      .sort((a, b) =>
        Number(b.item.category === product.category) - Number(a.item.category === product.category)
        || Number(Boolean(resolveProductImage(b.item))) - Number(Boolean(resolveProductImage(a.item)))
        || (b.capturedAt || "").localeCompare(a.capturedAt || "")
        || a.value - b.value)
      .filter(entry => { const key = entry.item.name.toLocaleLowerCase("pt-BR"); if (seen.has(key)) return false; seen.add(key); return true; });
  })();
  const winnerProducts = winnerAll.slice(0, 18);
  const winnerStore = catalog?.stores.find(store => String(store.id) === String(storeOffers[0]?.establishmentId));
  const winnerNeighborhood = cleanValue(winnerStore?.neighborhood || storeOffers[0]?.neighborhood, "");
  const winnerLastCheck = winnerAll.reduce<string | undefined>(
    (latest, entry) => (!latest || (entry.capturedAt && entry.capturedAt > latest) ? entry.capturedAt : latest),
    storeOffers[0]?.capturedAt,
  );
  const winnerCategories = [...winnerAll.reduce((map, entry) => {
    const label = formatCategoryLabel(entry.item.category);
    map.set(label, (map.get(label) || 0) + 1);
    return map;
  }, new Map<string, number>())].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([label]) => label);

  const fichaFields: Array<{ icon: typeof Tag; label: string; value: string }> = [
    { icon: Tag, label: "Marca", value: cleanValue(product.brand, "") },
    { icon: Factory, label: "Fabricante", value: cleanValue(extra.manufacturer, "") },
    { icon: Layers3, label: "Categoria", value: formatCategoryLabel(product.category) },
    { icon: Package, label: "Embalagem", value: cleanValue(product.size, "") || cleanValue(product.unit, "") },
    { icon: BadgeCheck, label: "Código de barras", value: cleanValue(extra.barcode || product.barcode, "") },
    { icon: Store, label: "Lojas com preço", value: storeOffers.length ? String(storeOffers.length) : "" },
    { icon: CalendarDays, label: "Cadastrado no catálogo", value: product.createdAt ? formatDate(product.createdAt) : "" },
    { icon: CalendarDays, label: "Última atualização", value: lastCheck ? formatDate(lastCheck) : "" },
  ].filter(field => field.value);

  return (
    <div className="pdl-page">
      <PublicHeader />

      <main id="conteudo-principal" className="pdl-main">
        <section className="pdl-hero">
          <nav className="pdl-crumbs" aria-label="Navegação estrutural">
            <Link to="/"><Home aria-hidden="true" /><span>Início</span></Link>
            <ChevronRight aria-hidden="true" />
            <Link to={`/buscar?q=${encodeURIComponent(product.category)}`}>{formatCategoryLabel(product.category)}</Link>
            <ChevronRight aria-hidden="true" />
            <span>{product.name}</span>
          </nav>

          <div className="pdl-hero__grid">
            <div className="pdl-hero__copy">
              <div className="pdl-hero__tags">
                <span className="pdl-live" data-syncing={syncing ? "true" : "false"}>
                  <RadioTower aria-hidden="true" />
                  {syncing ? "Sincronizando com o banco…" : single ? "Preço monitorado em tempo real" : `Comparando ${storeOffers.length} estabelecimentos`}
                  {liveAt && !syncing && <small>· {formatClock(liveAt)}</small>}
                </span>
                <span className="pdl-chip"><Tag aria-hidden="true" />{cleanValue(product.brand, formatCategoryLabel(product.category))}</span>
              </div>
              <h1>{product.name}</h1>
              <p>{cleanValue(product.size, "") || cleanValue(product.unit, "") || "Embalagem não informada"} · {formatCategoryLabel(product.category)}</p>

              <div className="pdl-price">
                <div>
                  <small>{single ? "PREÇO REGISTRADO" : selected ? "OFERTA SELECIONADA" : "MENOR PREÇO ENCONTRADO"}</small>
                  <strong>{brl.format(price)}</strong>
                  <Link to={storeHref}><Store aria-hidden="true" />{displayed?.establishment || product.establishment}</Link>
                  <CatalogDateTag createdAt={product.createdAt} updatedAt={displayed?.capturedAt || product.capturedAt} category={product.category} variant="full" className="pdl-upd" />
                </div>
                {!single && spread > 0 && price > storeOffers[0].value && (
                  <span className="pdl-price__save"><TrendingUp aria-hidden="true" />{brl.format(price - storeOffers[0].value)} acima do menor preço</span>
                )}
                {dropped > 0 && (
                  <span className="pdl-price__save"><TrendingDown aria-hidden="true" />{brl.format(dropped)} abaixo do preço anterior</span>
                )}
                {displayed?.promo ? (
                  <PriceChangeBadge promo={displayed.promo} />
                ) : previous > 0 && previous < price && (
                  <PriceChangeBadge current={price} previous={previous} capturedAt={displayed?.capturedAt} />
                )}
              </div>

              {canBuyDisplayedOnline && onlineStore && (
                <Link className="pdl-buy-online" to={`/loja/${onlineStore.merchantId}`}>
                  <ShoppingBasket aria-hidden="true" />Comprar online nesta loja
                </Link>
              )}

              <div className="pdl-calc" aria-label="Calculadora de economia">
                <div className="pdl-qty" role="group" aria-label="Quantidade">
                  <button type="button" onClick={() => setQuantity(q => Math.max(1, q - 1))} aria-label="Diminuir quantidade" disabled={quantity <= 1}><Minus aria-hidden="true" /></button>
                  <output aria-live="polite">{quantity}</output>
                  <button type="button" onClick={() => setQuantity(q => Math.min(99, q + 1))} aria-label="Aumentar quantidade"><Plus aria-hidden="true" /></button>
                </div>
                <div className="pdl-calc__total">
                  <small>Total no menor preço</small>
                  <strong>{brl.format(bestPrice * quantity)}</strong>
                </div>
                {saveVsMax > 0 ? (
                  <p className="pdl-calc__save"><PiggyBank aria-hidden="true" />
                    Economize <b>{brl.format(saveVsMax * quantity)}</b> vs. maior preço
                    {saveVsAverage > 0.004 && <> · <b>{brl.format(saveVsAverage * quantity)}</b> vs. média</>}
                  </p>
                ) : (
                  <p className="pdl-calc__save is-neutral"><BadgeCheck aria-hidden="true" />
                    {single ? "Único preço publicado até agora" : "Mesmo preço em todas as lojas comparadas"}
                  </p>
                )}
              </div>

              <div className="pdl-actions">
                <button ref={primaryActionRef} type="button" className="pdl-actions__primary" onClick={() => void addToBasket(basketTarget, quantity)}>
                  <ShoppingBasket aria-hidden="true" />{inBasket ? `Atualizar lista · ${quantity}×` : `Adicionar ${quantity}× à lista`}
                </button>
                <button type="button" className={favorite ? "is-active" : ""} onClick={() => void toggleFavorite(product.id)} aria-pressed={favorite}>
                  <Heart aria-hidden="true" fill={favorite ? "currentColor" : "none"} />{favorite ? "Salvo" : "Salvar"}
                </button>
                <button type="button" onClick={() => void shareProduct()}>
                  <Share2 aria-hidden="true" />Compartilhar
                </button>
                <button type="button" className="pdl-actions__ghost" onClick={() => void loadCatalog(true)} disabled={syncing}>
                  <RefreshCw aria-hidden="true" />Atualizar preços
                </button>
              </div>
            </div>

            <figure className="pdl-hero__visual">
              {imageSource ? (
                <button
                  type="button"
                  className="pdl-zoom"
                  onClick={() => setZoomOpen(true)}
                  onMouseMove={event => {
                    const rect = event.currentTarget.getBoundingClientRect();
                    setZoomOrigin(`${((event.clientX - rect.left) / rect.width) * 100}% ${((event.clientY - rect.top) / rect.height) * 100}%`);
                  }}
                  aria-label={`Ampliar imagem de ${product.name}`}
                >
                  <img src={imageSource} alt={product.name} loading="eager" decoding="async"
                    style={{ transformOrigin: zoomOrigin }} onError={() => setImageFailed(true)} />
                  <span className="pdl-zoom__hint"><ZoomIn aria-hidden="true" />Toque para ampliar</span>
                </button>
              ) : (
                <div className="pdl-noimage">
                  <CategoryPlaceholder category={product.category} name={product.name} />
                  <p>Foto ainda não cadastrada. Preços conferidos:</p>
                  {storeOffers.length > 0 && (
                    <ul className="pdl-noimage__offers">
                      {storeOffers.slice(0, 3).map(offer => (
                        <li key={String(offer.establishmentId)}>
                          <StoreNameLink name={offer.establishment} slug={offer.establishmentSlug} id={offer.establishmentId} />
                          <b>{brl.format(offer.value)}</b>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              {!single && <span className="pdl-visual__stores">{storeOffers.length} lojas comparadas</span>}
              <figcaption><ShieldCheck aria-hidden="true" />Imagem informativa, embalagem pode variar</figcaption>
            </figure>
          </div>
        </section>

        <section className="pdl-facts" aria-label="Resumo de preços">
          <span><small>{single ? "Preço publicado" : "Menor preço"}</small><b>{brl.format(bestPrice)}</b><em><StoreNameLink name={storeOffers[0]?.establishment || product.establishment} slug={storeOffers[0]?.establishmentSlug || product.establishmentSlug} id={storeOffers[0]?.establishmentId || product.establishmentId} /></em></span>
          <span><small>Economia vs. maior</small><b className={saveVsMax > 0 ? "is-save" : ""}>{saveVsMax > 0 ? brl.format(saveVsMax) : "—"}</b><em>{saveVsMax > 0 ? `maior preço ${brl.format(maxPrice)}` : single ? "só uma loja por enquanto" : "preço igual nas lojas"}</em></span>
          <span><small>Preço médio</small><b>{brl.format(average)}</b><em>{storeOffers.length} {storeOffers.length === 1 ? "loja comparada" : "lojas comparadas"}</em></span>
          <span><small>Última conferência</small><b>{formatDate(lastCheck)}</b><em>confirme na loja antes de sair</em></span>
        </section>

        <div className="pdl-columns">
          <div className="pdl-maincol">
            <section className="pdl-card pdl-compare" aria-labelledby="pdl-compare-title">
              <header>
                <div>
                  <small>COMPARAÇÃO DE PREÇOS</small>
                  <h2 id="pdl-compare-title">{single ? "Onde encontrar" : "Preço por estabelecimento"}</h2>
                </div>
                <Link to="/cidades"><MapPin aria-hidden="true" />Lojas por cidade</Link>
              </header>
              <ol className="pdl-compare__list">
                {storeOffers.map((offer, index) => {
                  const active = String(displayed?.establishmentId) === String(offer.establishmentId);
                  const diff = offer.value - bestPrice;
                  const offerProduct = catalog?.products.find(item => String(item.id) === String(offer.productId));
                  return (
                    <li key={`${offer.establishmentId}-${offer.productId}`} className={`${index === 0 ? "is-best" : ""}${active ? " is-active" : ""}`}>
                      <span className="pdl-compare__rank">{index === 0 ? <BadgeCheck aria-hidden="true" /> : index + 1}</span>
                      <span className="pdl-compare__store">
                        <strong><StoreNameLink name={offer.establishment} slug={offer.establishmentSlug} id={offer.establishmentId} /></strong>
                        <small>{offer.neighborhood || "Feijó"}{offer.productBrand ? ` · ${offer.productBrand}` : ""} · conferido em {formatDate(offer.capturedAt)}</small>
                        <span className="pdl-compare__bar" aria-hidden="true">
                          <i style={{ width: `${Math.max(12, (offer.value / (maxPrice || offer.value)) * 100)}%` }} />
                        </span>
                      </span>
                      <span className="pdl-compare__price">
                        <b>{brl.format(offer.value)}</b>
                        <small className={diff > 0 ? "is-diff" : "is-best-price"}>
                          {diff > 0 ? `+${brl.format(diff)} vs. menor` : single ? "preço publicado" : "menor preço"}
                        </small>
                        <PriceStatus value={offer.value} previous={offer.previousPrice} />
                      </span>
                      <span className="pdl-compare__actions">
                        {!active && (
                          <Link to={`/produto/${offer.productSlug || offer.productId}?oferta=${encodeURIComponent(String(offer.establishmentId))}`}>Ver oferta</Link>
                        )}
                        <Link to={`/estabelecimento/${offer.establishmentSlug || offer.establishmentId}`}>Ir à loja<ArrowUpRight aria-hidden="true" /></Link>
                        {offerProduct && (
                          <button type="button" onClick={() => void addToBasket(offerProduct)}>
                            <ShoppingBasket aria-hidden="true" />Adicionar
                          </button>
                        )}
                      </span>
                    </li>
                  );
                })}
                {!storeOffers.length && <li className="pdl-compare__empty">Nenhum preço publicado para este item ainda. Volte em breve ou busque um similar abaixo.</li>}
              </ol>
            </section>

            <section className="pdl-card pdl-history" aria-labelledby="pdl-history-title">
              <header>
                <div><small>HISTÓRICO{historyStoreName ? ` · ${historyStoreName.toLocaleUpperCase("pt-BR")}` : ""}</small><h2 id="pdl-history-title"><History aria-hidden="true" /> Como o preço se moveu{historyStoreName ? " nesta loja" : ""}</h2></div>
                {historyPoints.length >= 2 && (
                  <div className="pdl-history__periods" role="group" aria-label="Período do histórico">
                    {([["30", "30 dias"], ["90", "90 dias"], ["180", "6 meses"], ["all", "Tudo"]] as const).map(([value, label]) => (
                      <button key={value} type="button" aria-pressed={historyPeriod === value}
                        onClick={() => { setHistoryPeriod(value); setActiveHistory(null); }}>{label}</button>
                    ))}
                  </div>
                )}
              </header>
              {historyStores.length > 1 && (
                <div className="pdl-history__stores" role="group" aria-label="Estabelecimento do histórico">
                  {historyStores.map(store => (
                    <button key={store.id} type="button" aria-pressed={historyStoreId === store.id}
                      onClick={() => { setHistoryStore(store.id); setActiveHistory(null); }}>
                      <Store aria-hidden="true" />{store.name}
                    </button>
                  ))}
                </div>
              )}
              {historyPoints.length >= 2 ? (() => {
                const cutoff = historyPeriod === "all" ? 0 : Date.now() - Number(historyPeriod) * 24 * 60 * 60 * 1000;
                const points = historyPoints.filter(point => Date.parse(point.date) >= cutoff);
                const shown = points.length >= 2 ? points : historyPoints.slice(-2);
                const values = shown.map(point => point.value);
                const min = Math.min(...values);
                const max = Math.max(...values);
                const pad = Math.max((max - min) * 0.18, max * 0.04, 0.5);
                const yMin = Math.max(0, min - pad);
                const yMax = max + pad;
                const W = 640, H = 210, L = 58, R = 16, T = 18, B = 30;
                const x = (i: number) => L + (shown.length === 1 ? (W - L - R) / 2 : (i / (shown.length - 1)) * (W - L - R));
                const y = (v: number) => T + (1 - (v - yMin) / (yMax - yMin || 1)) * (H - T - B);
                const coords = shown.map((point, i) => ({ ...point, cx: x(i), cy: y(point.value), i }));
                const line = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c.cx.toFixed(1)},${c.cy.toFixed(1)}`).join(" ");
                const area = `${line} L${coords[coords.length - 1].cx.toFixed(1)},${H - B} L${coords[0].cx.toFixed(1)},${H - B} Z`;
                const first = shown[0], last = shown[shown.length - 1];
                const change = last.value - first.value;
                const changePct = first.value > 0 ? (change / first.value) * 100 : 0;
                const active = activeHistory !== null && coords[activeHistory] ? coords[activeHistory] : coords[coords.length - 1];
                const prev = active.i > 0 ? shown[active.i - 1] : undefined;
                const activeChange = prev ? active.value - prev.value : 0;
                const ticks = [0, 1, 2, 3].map(i => yMin + ((yMax - yMin) * i) / 3);
                const xLabels = [...new Set([0, Math.floor((shown.length - 1) / 2), shown.length - 1])];
                return (
                  <>
                    <p className={`pdl-history__trend ${change > 0 ? "is-up" : change < 0 ? "is-down" : ""}`}>
                      {change > 0 ? <TrendingUp aria-hidden="true" /> : change < 0 ? <TrendingDown aria-hidden="true" /> : <History aria-hidden="true" />}
                      {change === 0
                        ? `Preço estável em ${brl.format(last.value)} no período`
                        : `${change > 0 ? "Subiu" : "Baixou"} ${brl.format(Math.abs(change))} (${Math.abs(changePct).toFixed(1).replace(".", ",")}%) ${first.previous ? "desde o preço anterior" : `de ${formatDate(first.date)}`} até ${formatDate(last.date)}`}
                      <span>menor {brl.format(min)} · maior {brl.format(max)} · atual {brl.format(last.value)}</span>
                    </p>
                    <div className="pdl-history__wrap">
                      <svg className="pdl-history__chart" viewBox={`0 0 ${W} ${H}`} role="img"
                        aria-label={`Histórico de preço entre ${brl.format(min)} e ${brl.format(max)}, ${shown.length} registros, atual ${brl.format(last.value)}`}>
                        <defs>
                          <linearGradient id="pdl-history-fill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
                            <stop offset="100%" stopColor="currentColor" stopOpacity="0.02" />
                          </linearGradient>
                        </defs>
                        {ticks.map(tick => (
                          <g key={tick}>
                            <line x1={L} x2={W - R} y1={y(tick)} y2={y(tick)} className="pdl-history__grid" />
                            <text x={L - 8} y={y(tick) + 4} textAnchor="end" className="pdl-history__axis">{brl.format(tick)}</text>
                          </g>
                        ))}
                        <path d={area} fill="url(#pdl-history-fill)" stroke="none" />
                        <path d={line} fill="none" className="pdl-history__line" strokeLinejoin="round" strokeLinecap="round" />
                        {coords.map(c => (
                          <g key={`${c.date}-${c.value}-${c.i}`}>
                            <circle cx={c.cx} cy={c.cy} r="14" fill="transparent" className="pdl-history__hit"
                              onMouseEnter={() => setActiveHistory(c.i)} onClick={() => setActiveHistory(c.i)}>
                              <title>{`${c.previous ? `Antes de ${formatDate(c.date)}` : formatDate(c.date)} · ${brl.format(c.value)}${c.establishment ? ` · ${c.establishment}` : ""}`}</title>
                            </circle>
                            <circle cx={c.cx} cy={c.cy} r={active.i === c.i ? 6 : 4}
                              className={`pdl-history__dot${c.value === min ? " is-min" : ""}${c.value === max ? " is-max" : ""}${active.i === c.i ? " is-active" : ""}`} />
                          </g>
                        ))}
                        {xLabels.map(i => (
                          <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === shown.length - 1 ? "end" : "middle"} className="pdl-history__axis">
                            {shown[i].previous ? "Anterior" : formatDate(shown[i].date)}
                          </text>
                        ))}
                      </svg>
                      <div className="pdl-history__tooltip" role="status">
                        <b>{brl.format(active.value)}</b>
                        <span>{active.previous ? `Preço anterior a ${formatDate(active.date)}` : formatDate(active.date)}{active.establishment ? ` · ${active.establishment}` : ""}</span>
                        {prev && activeChange !== 0 && (
                          <em className={activeChange > 0 ? "is-up" : "is-down"}>
                            {activeChange > 0 ? "▲" : "▼"} {brl.format(Math.abs(activeChange))} vs. registro anterior
                          </em>
                        )}
                        {active.value === min && <em className="is-down">menor preço do período</em>}
                        {active.value === max && max !== min && <em className="is-up">maior preço do período</em>}
                      </div>
                    </div>
                    <ul className="pdl-history__points">
                      {shown.slice(-5).map(point => (
                        <li key={`${point.date}-${point.value}-${point.previous ? "p" : "c"}`}><span>{point.previous ? "Anterior" : formatDate(point.date)}</span><b>{brl.format(point.value)}</b></li>
                      ))}
                    </ul>
                  </>
                );
              })() : (
                <p className="pdl-history__honest">
                  <Info aria-hidden="true" />
                  {historyPoints.length === 1
                    ? `Primeiro registro em ${formatDate(historyPoints[0].date)} a ${brl.format(historyPoints[0].value)}. Quando o preço mudar, a evolução aparece aqui.`
                    : "Ainda sem registros anteriores para desenhar a evolução deste preço."}
                </p>
              )}
            </section>
          </div>

          <aside className="pdl-side">
            {fichaFields.length > 0 && (
              <section className="pdl-card pdl-sheet" aria-labelledby="pdl-sheet-title">
                <h2 id="pdl-sheet-title"><Info aria-hidden="true" />Ficha do produto</h2>
                <dl>
                  {fichaFields.map(field => (
                    <div key={field.label}>
                      <dt><field.icon aria-hidden="true" />{field.label}</dt>
                      <dd>{field.value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            <section className="pdl-card pdl-trust" aria-label="Como funciona">
              <h2><ShieldCheck aria-hidden="true" />Preço conferido, sem surpresa</h2>
              <ul>
                <li><BadgeCheck aria-hidden="true" />Preços coletados nos estabelecimentos de Feijó e datados em cada oferta.</li>
                <li><RefreshCw aria-hidden="true" />Use “Atualizar preços” para reler o banco agora{liveAt ? ` — última leitura às ${formatClock(liveAt)}` : ""}.</li>
                <li><Store aria-hidden="true" />Disponibilidade e preço final são confirmados na loja.</li>
              </ul>
            </section>
          </aside>
        </div>

        {similarRail.length > 0 && (
          <section className="pdl-rail" aria-labelledby="pdl-similar-title">
            <header>
              <div>
                <small>{similar.length ? "ALTERNATIVAS" : `MAIS DE ${formatCategoryLabel(product.category).toUpperCase()}`}</small>
                <h2 id="pdl-similar-title"><Sparkles aria-hidden="true" />{similar.length ? "Produtos similares" : "Menores preços da categoria"}</h2>
              </div>
              <Link to={`/buscar?q=${encodeURIComponent(product.category)}`}>Ver categoria<ArrowRight aria-hidden="true" /></Link>
            </header>
            <ul className="pdl-rail__track">
              {similarRail.map(item => (
                <li key={item.id}>
                  <Link to={`/produto/${item.slug || item.id}`} className="pdl-rail__card">
                    <ProductThumb product={item} size="md" className="pdl-rail__thumb" />
                    <span className="pdl-rail__name">{item.name}</span>
                    <small>{cleanValue(item.brand, "")}{item.size || item.unit ? ` · ${item.size || item.unit}` : ""}</small>
                    <span className="pdl-rail__price"><b>{brl.format(item.minPrice)}</b><em><StoreNameLink name={item.establishment} slug={item.establishmentSlug} id={item.establishmentId} /></em></span>
                  </Link>
                </li>
              ))}
              {/* Poucos itens de verdade: a fileira se completa com blocos
                  úteis do próprio Preço Certo, nunca com espaço vazio. */}
              {similarRail.length < 6 && (
                <>
                  <li>
                    <Link to={`/buscar?q=${encodeURIComponent(product.category)}`} className="pdl-rail__card pdl-rail__promo">
                      <Sparkles aria-hidden="true" />
                      <span className="pdl-rail__name">Veja tudo de {formatCategoryLabel(product.category)}</span>
                      <small>Todos os preços da categoria em Feijó, do menor para o maior.</small>
                      <span className="pdl-rail__promo-cta">Ver categoria<ArrowRight aria-hidden="true" /></span>
                    </Link>
                  </li>
                  <li>
                    <Link to="/minha-lista" className="pdl-rail__card pdl-rail__promo">
                      <ShoppingBasket aria-hidden="true" />
                      <span className="pdl-rail__name">Monte sua lista e compare</span>
                      <small>A lista soma a compra inteira e mostra onde sai mais barato.</small>
                      <span className="pdl-rail__promo-cta">Minha lista<ArrowRight aria-hidden="true" /></span>
                    </Link>
                  </li>
                  <li>
                    <Link to="/buscar" className="pdl-rail__card pdl-rail__promo">
                      <PackageSearch aria-hidden="true" />
                      <span className="pdl-rail__name">Compare antes de sair de casa</span>
                      <small>Busque qualquer produto e veja o menor preço da cidade.</small>
                      <span className="pdl-rail__promo-cta">Buscar produto<ArrowRight aria-hidden="true" /></span>
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </section>
        )}

        {storeOffers[0] && (
          <section className="pdl-rail" aria-labelledby="pdl-winner-title">
            <header>
              <div>
                <small>APROVEITE A VIAGEM{winnerAll.length ? ` · ${winnerAll.length} ${winnerAll.length === 1 ? "PRODUTO" : "PRODUTOS"} COM PREÇO NESTA LOJA` : ""}</small>
                <h2 id="pdl-winner-title"><Store aria-hidden="true" />Outros produtos em <StoreNameLink name={storeOffers[0].establishment} slug={storeOffers[0].establishmentSlug} id={storeOffers[0].establishmentId} /></h2>
              </div>
              <Link to={`/estabelecimento/${storeOffers[0].establishmentSlug || storeOffers[0].establishmentId}`}>Ver loja<ArrowRight aria-hidden="true" /></Link>
            </header>
            <ul className="pdl-rail__track">
              {winnerProducts.map(({ item, value, capturedAt }) => (
                <li key={item.id}>
                  <Link to={`/produto/${item.slug || item.id}`} className="pdl-rail__card">
                    <ProductThumb product={item} size="md" className="pdl-rail__thumb" />
                    <span className="pdl-rail__name">{item.name}</span>
                    <small>{cleanValue(item.brand, "")}{item.size || item.unit ? ` · ${item.size || item.unit}` : ""}</small>
                    <span className="pdl-rail__price"><b>{brl.format(value)}</b><em>conferido em {formatDate(capturedAt)}</em></span>
                  </Link>
                </li>
              ))}
              {/* Loja com poucos produtos: completa a fileira com informação
                  real da loja e chamadas do Preço Certo, sem vazio. */}
              {winnerProducts.length < 6 && (
                <>
                  <li>
                    <Link to={`/estabelecimento/${storeOffers[0].establishmentSlug || storeOffers[0].establishmentId}`} className="pdl-rail__card pdl-rail__promo">
                      <Store aria-hidden="true" />
                      <span className="pdl-rail__name">{storeOffers[0].establishment}</span>
                      <small>
                        {winnerNeighborhood ? `${winnerNeighborhood} · ` : ""}
                        {winnerAll.length} {winnerAll.length === 1 ? "produto" : "produtos"} com preço
                        {winnerLastCheck ? ` · conferido em ${formatDate(winnerLastCheck)}` : ""}
                        {winnerCategories.length ? ` · ${winnerCategories.join(", ")}` : ""}
                      </small>
                      <span className="pdl-rail__promo-cta">Ver catálogo completo<ArrowRight aria-hidden="true" /></span>
                    </Link>
                  </li>
                  <li>
                    <Link to="/minha-lista" className="pdl-rail__card pdl-rail__promo">
                      <ShoppingBasket aria-hidden="true" />
                      <span className="pdl-rail__name">Leve a lista pronta</span>
                      <small>Adicione os itens e compare o total da compra entre as lojas.</small>
                      <span className="pdl-rail__promo-cta">Minha lista<ArrowRight aria-hidden="true" /></span>
                    </Link>
                  </li>
                  <li>
                    <Link to="/buscar" className="pdl-rail__card pdl-rail__promo">
                      <PiggyBank aria-hidden="true" />
                      <span className="pdl-rail__name">Menores preços de Feijó</span>
                      <small>Compare qualquer produto antes de sair de casa e economize.</small>
                      <span className="pdl-rail__promo-cta">Buscar produto<ArrowRight aria-hidden="true" /></span>
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </section>
        )}

        <nav className="pdl-back" aria-label="Voltar">
          <Link to="/"><ArrowLeft aria-hidden="true" />Voltar para a homepage</Link>
          <Link to="/buscar">Buscar outro produto <ArrowRight aria-hidden="true" /></Link>
        </nav>
      </main>

      <PublicFooter />

      <div className={`pdl-mobile-bar${showMobileBar ? " is-visible" : ""}`} aria-hidden={!showMobileBar}>
        <div><small>{single ? "Preço registrado" : "Menor preço"}</small><strong>{brl.format(price)}</strong></div>
        <button type="button" tabIndex={showMobileBar ? 0 : -1} onClick={() => void addToBasket(basketTarget)}>
          <ShoppingBasket aria-hidden="true" />{inBasket ? "Na lista" : "Adicionar"}
        </button>
      </div>
      {zoomOpen && imageSource && (
        <div className="pdl-lightbox" role="dialog" aria-modal="true" aria-label={`Imagem ampliada de ${product.name}`}
          onClick={() => setZoomOpen(false)}>
          <button type="button" className="pdl-lightbox__close" onClick={() => setZoomOpen(false)} aria-label="Fechar imagem ampliada" autoFocus>
            <X aria-hidden="true" />
          </button>
          <figure onClick={event => event.stopPropagation()}>
            <img src={imageSource} alt={product.name} />
            <figcaption>{product.name} · {brl.format(bestPrice)} em {storeOffers[0]?.establishment || product.establishment}</figcaption>
          </figure>
        </div>
      )}
      {message && <div className="pdl-toast" role="status" aria-live="polite">{message}</div>}
    </div>
  );
}

export default ProductDetailLive2026;
