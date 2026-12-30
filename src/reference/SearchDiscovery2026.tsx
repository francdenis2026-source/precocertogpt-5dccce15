import {ProductPhoto} from "../shop/ProductPhoto";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BadgeCheck, Building2, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, ExternalLink, Heart, LockKeyhole, MapPin, PackageSearch, RotateCcw, Search, ShoppingBasket, ShoppingCart, SlidersHorizontal, Store, TrendingDown, X } from "lucide-react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import type { CatalogPayload, Product, StoreRow } from "../data/catalog";
import { productRecency } from "../data/featuredRotation";
import { fetchSectorCatalog, getCachedSectorCatalog, productHasSectorOffer, sectorStores } from "../data/sectorCatalog";
import { getMarketplaceSector, marketplaceSectors, type MarketplaceSectorId } from "./MarketplaceSectors";
import { AppDock, PublicFooter, PublicHeader } from "./PublicChrome";
import { readableName } from "../lib/displayName";
import { dedupeEquivalentProducts } from "../lib/productSearch";
import { searchStores, shopSearch } from "../lib/shopSearch";
import { ProductCard, ProductCardSkeleton } from "../shop/ProductCard";
import { useIsGuest } from "../shop/useIsGuest";
import { useFavorites } from "../features/favorites/FavoritesProvider";
import { addToBasketWithAuthGuard } from "../lib/basket";
import { useProductOnlineSales } from "../lib/onlineSalesAvailability";
import { CatalogViewToggle, useCatalogView } from "../components/catalog/CatalogViewToggle";
import { trackSearch } from "../lib/analytics";
import { categoryKey, dedupeCategories, formatCategoryLabel } from "../lib/categoryLabels";
import "./SearchDiscovery2026.css";
import "../shop/results.css";
import { CatalogDateTag } from "../components/catalog/UpdatedTag";

const FREE_PREVIEW_LIMIT=4;
const PAGE_SIZE=24;
const brl=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
const intBr=new Intl.NumberFormat("pt-BR");
const normalize=(value:string)=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR").trim();
type SortMode="relevance"|"recent"|"lowest"|"highest"|"name"|"stores";
function ProductComparisonModal({product,onClose}:{product:Product;onClose:()=>void}){
 const closeRef=useRef<HTMLButtonElement>(null);
 const dialogRef=useRef<HTMLElement>(null);
 const offers=(product.offers?.length?product.offers:[{establishmentId:product.establishmentId,establishmentSlug:product.establishmentSlug,establishment:product.establishment,neighborhood:product.neighborhood,storeColor:product.storeColor,value:product.minPrice,capturedAt:product.capturedAt}]).slice().sort((a,b)=>a.value-b.value);
 const lowest=offers[0]?.value??product.minPrice;
 const highest=offers.at(-1)?.value??product.maxPrice;
 const saving=Math.max(0,highest-lowest);
 const {isFavorite,toggleFavorite}=useFavorites();
 const favorite=isFavorite(product.id);
 const [basketMessage,setBasketMessage]=useState("");
 const {canBuyOnline,merchantId}=useProductOnlineSales(product.id,offers[0]?.establishmentId??product.establishmentId,offers[0]?.establishmentSlug??product.establishmentSlug);
 const handleAddToBasket=async()=>{
  const result=await addToBasketWithAuthGuard(product.id);
  if(result==="auth-required")return;
  setBasketMessage(result==="exists"?"Já está na sua cesta.":"Adicionado à cesta.");
  window.setTimeout(()=>setBasketMessage(""),2200);
 };
 useEffect(()=>{
  /* Trava robusta: só "overflow:hidden" no body não segura o rubber-band
     do Safari/iOS — ao arrastar a lista de lojas dentro do modal, a página
     de fundo "vazava" por baixo do dock inferior fixo. Fixar o body na
     posição atual (position:fixed + top negativo) e devolver o scroll ao
     fechar elimina esse vazamento nas duas plataformas. */
  const scrollY=window.scrollY;
  const body=document.body;
  const previous={position:body.style.position,top:body.style.top,left:body.style.left,right:body.style.right,width:body.style.width,overflow:body.style.overflow};
  body.style.position="fixed";
  body.style.top=`-${scrollY}px`;
  body.style.left="0";
  body.style.right="0";
  body.style.width="100%";
  body.style.overflow="hidden";
  closeRef.current?.focus();
  const onKeyDown=(event:KeyboardEvent)=>{
   if(event.key==="Escape"){onClose();return}
   if(event.key!=="Tab"||!dialogRef.current)return;
   const focusable=Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])'));
   if(!focusable.length)return;
   const first=focusable[0],last=focusable.at(-1)!;
   if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
   else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
  };
  window.addEventListener("keydown",onKeyDown);
  return()=>{
   body.style.position=previous.position;
   body.style.top=previous.top;
   body.style.left=previous.left;
   body.style.right=previous.right;
   body.style.width=previous.width;
   body.style.overflow=previous.overflow;
   window.scrollTo(0,scrollY);
   window.removeEventListener("keydown",onKeyDown);
  };
 },[onClose]);
 const meaningful=(value?:string)=>{const v=(value||"").trim();return v&&v!=="-"?v:undefined};
 const eyebrow=[meaningful(formatCategoryLabel(product.category)),meaningful(product.brand)].filter(Boolean).join(" · ");
 const descriptor=[meaningful(product.size)||meaningful(product.unit),`${offers.length} ${offers.length===1?"estabelecimento":"estabelecimentos"}`].filter(Boolean).join(" · ");
 return <div className="search26-modal" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)onClose()}}>
  <section ref={dialogRef} className="search26-modal__dialog" role="dialog" aria-modal="true" aria-labelledby="search26-modal-title" aria-describedby="search26-modal-description">
   <span className="search26-modal__grip" aria-hidden="true"/>
   <div className="search26-modal__hero">
    <div className="search26-modal__hero-top">
     {eyebrow?<span className="search26-modal__eyebrow">{eyebrow}</span>:<span/>}
     <button ref={closeRef} type="button" className="search26-modal__close" onClick={onClose} aria-label="Fechar detalhes do produto"><X aria-hidden="true"/></button>
    </div>
    <div className="search26-modal__hero-main">
     <ProductPhoto product={product} eager/>
     <div className="search26-modal__hero-copy">
      <h2 id="search26-modal-title">{product.name}</h2>
      {descriptor&&<p id="search26-modal-description">{descriptor}</p>}
     </div>
    </div>
    <div className="search26-modal__hero-price">
     <div><small>Melhor preço</small><strong>{brl.format(lowest)}</strong><CatalogDateTag createdAt={product.createdAt} updatedAt={offers[0]?.capturedAt || product.capturedAt} category={product.category} variant="full" /></div>
     {saving>0&&<span><TrendingDown aria-hidden="true"/> Economize até {brl.format(saving)}</span>}
    </div>
   </div>

   <div className="search26-modal__body">
    <div className="search26-modal__actions">
     <button type="button" className={`search26-modal__action${favorite?" is-active":""}`} onClick={()=>void toggleFavorite(product.id)}>
      <Heart aria-hidden="true" fill={favorite?"currentColor":"none"}/> {favorite?"Nos favoritos":"Favoritar"}
     </button>
     <button type="button" className="search26-modal__action" onClick={()=>void handleAddToBasket()}>
      <ShoppingBasket aria-hidden="true"/> Adicionar à cesta
     </button>
    </div>
    {basketMessage&&<p className="search26-modal__toast" role="status">{basketMessage}</p>}
    {canBuyOnline&&merchantId&&<Link className="search26-modal__buy" to={`/loja/${merchantId}`} onClick={onClose}><ShoppingCart aria-hidden="true"/> Comprar online nesta loja</Link>}

    <div className="search26-modal__stores">
     <div className="search26-modal__stores-head"><span><BadgeCheck aria-hidden="true"/> Onde encontrar, do menor para o maior preço</span></div>
     <div className="search26-modal__offer-list">{offers.map((offer,index)=><Link to={`/estabelecimento/${offer.establishmentSlug||offer.establishmentId}`} className={index===0?"is-best":undefined} key={`${offer.establishmentId}-${offer.value}`} onClick={onClose}><i style={{backgroundColor:offer.storeColor||"#14795d"}}><Store aria-hidden="true"/></i><span><strong>{offer.establishment||"Comércio local"}</strong><small><MapPin aria-hidden="true"/>{offer.neighborhood||"Feijó-AC"}</small></span><div><b>{brl.format(offer.value)}</b>{index===0&&<em>Melhor preço</em>}</div><ArrowRight aria-hidden="true"/></Link>)}</div>
     <div className="search26-modal__freshness"><Clock3 aria-hidden="true"/><span>Preços informativos. Confirme a disponibilidade no estabelecimento antes de comprar.</span></div>
    </div>
   </div>

   <footer className="search26-modal__footer"><Link to={`/produto/${product.slug||product.id}`} onClick={onClose}>Ver página completa do produto <ExternalLink aria-hidden="true"/></Link></footer>
  </section>
 </div>
}

const SORT_OPTIONS:{id:SortMode;label:string}[]=[
 {id:"relevance",label:"Relevância"},
 {id:"recent",label:"Mais recentes"},
 {id:"lowest",label:"Menor preço"},
 {id:"highest",label:"Maior preço"},
 {id:"stores",label:"Mais estabelecimentos"},
 {id:"name",label:"Nome A-Z"},
];

/**
 * Painel "Filtrar busca". Antes era uma seção que se expandia inline, sob o
 * botão de filtro — <select> nativos empilhados, sem hierarquia visual, e
 * só permitia escolher UM estabelecimento por vez. Virou um painel próprio
 * (folha de tela cheia no mobile, diálogo centralizado no desktop, mesma
 * linguagem dos outros modais do site) com dois ganhos reais: os filtros
 * ganharam estrutura em seções tocáveis, e "Estabelecimentos" agora é uma
 * lista de checkboxes com busca embutida — dá pra marcar vários mercados de
 * uma vez (ex.: comparar só entre 3 mercados específicos) em vez de um só.
 * Os filtros continuam aplicando ao vivo (o estado é o mesmo que já
 * alimenta a busca); o painel só junta tudo num lugar organizado e fecha ao
 * confirmar.
 */
function SearchFiltersModal({
 stores,sector,setSector,selectedStores,toggleStore,clearStores,
 category,setCategory,categories,neighborhood,setNeighborhood,neighborhoods,
 minPrice,setMinPrice,maxPrice,setMaxPrice,sort,setSort,
 activeFilters,resultCount,onApply,onClose,onClearAll,
}:{
 stores:StoreRow[];sector:MarketplaceSectorId;setSector:(v:MarketplaceSectorId)=>void;
 selectedStores:string[];toggleStore:(id:string)=>void;clearStores:()=>void;
 category:string;setCategory:(v:string)=>void;categories:string[];
 neighborhood:string;setNeighborhood:(v:string)=>void;neighborhoods:string[];
 minPrice:string;setMinPrice:(v:string)=>void;maxPrice:string;setMaxPrice:(v:string)=>void;
 sort:SortMode;setSort:(v:SortMode)=>void;
 activeFilters:number;resultCount:number;onApply:()=>void;onClose:()=>void;onClearAll:()=>void;
}){
 const dialogRef=useRef<HTMLElement>(null);
 const closeRef=useRef<HTMLButtonElement>(null);
 const[storeQuery,setStoreQuery]=useState("");
 const filteredStores=useMemo(()=>{
  const needle=normalize(storeQuery);
  const sorted=[...stores].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"));
  if(!needle)return sorted;
  return sorted.filter(s=>normalize(s.name).includes(needle)||normalize(s.neighborhood||"").includes(needle));
 },[stores,storeQuery]);

 useEffect(()=>{
  const previousOverflow=document.body.style.overflow;
  const scrollY=window.scrollY;
  const body=document.body;
  const previous={position:body.style.position,top:body.style.top,left:body.style.left,right:body.style.right,width:body.style.width,overflow:previousOverflow};
  body.style.position="fixed";body.style.top=`-${scrollY}px`;body.style.left="0";body.style.right="0";body.style.width="100%";body.style.overflow="hidden";
  closeRef.current?.focus();
  const onKeyDown=(event:KeyboardEvent)=>{
   if(event.key==="Escape"){onClose();return}
   if(event.key!=="Tab"||!dialogRef.current)return;
   const focusable=Array.from(dialogRef.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])'));
   if(!focusable.length)return;
   const first=focusable[0],last=focusable.at(-1)!;
   if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
   else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
  };
  document.addEventListener("keydown",onKeyDown);
  return()=>{
   document.removeEventListener("keydown",onKeyDown);
   body.style.position=previous.position;body.style.top=previous.top;body.style.left=previous.left;body.style.right=previous.right;body.style.width=previous.width;body.style.overflow=previous.overflow;
   window.scrollTo(0,scrollY);
  };
 },[onClose]);

 return <div className="sfm-overlay" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)onClose()}}>
  <section ref={dialogRef} className="sfm-dialog" role="dialog" aria-modal="true" aria-labelledby="sfm-title">
   <header className="sfm-head">
    <div><h2 id="sfm-title">Filtrar busca</h2><p>{activeFilters>0?`${activeFilters} ${activeFilters===1?"filtro ativo":"filtros ativos"}`:"Refine por loja, tipo, categoria, bairro ou preço"}</p></div>
    <button ref={closeRef} type="button" className="sfm-close" onClick={onClose} aria-label="Fechar filtros"><X aria-hidden="true"/></button>
   </header>

   <div className="sfm-body">
    <div className="sfm-col sfm-col--refine">
     <div className="sfm-section">
      <h3>Ordenar por</h3>
      <div className="sfm-chips">{SORT_OPTIONS.map(opt=><button key={opt.id} type="button" className={sort===opt.id?"is-active":undefined} onClick={()=>setSort(opt.id)} aria-pressed={sort===opt.id}>{opt.label}</button>)}</div>
     </div>

     <div className="sfm-section">
      <h3>Tipo de comércio</h3>
      <div className="sfm-chips">
       <button type="button" className={sector==="all"?"is-active":undefined} onClick={()=>setSector("all" as MarketplaceSectorId)} aria-pressed={sector==="all"}>Todos os tipos</button>
       {marketplaceSectors.map(s=><button key={s.id} type="button" className={sector===s.id?"is-active":undefined} onClick={()=>setSector(s.id)} aria-pressed={sector===s.id}>{s.shortLabel}</button>)}
      </div>
     </div>

     <div className="sfm-section-row">
      <div className="sfm-section">
       <h3>Categoria</h3>
       <div className="sfm-select"><select value={category} onChange={e=>setCategory(e.target.value)}><option value="all">Todas</option>{categories.map(c=><option key={c} value={c}>{formatCategoryLabel(c)}</option>)}</select><ChevronDown aria-hidden="true"/></div>
      </div>
      <div className="sfm-section">
       <h3>Bairro</h3>
       <div className="sfm-select"><select value={neighborhood} onChange={e=>setNeighborhood(e.target.value)}><option value="all">Todos</option>{neighborhoods.map(n=><option key={n}>{n}</option>)}</select><ChevronDown aria-hidden="true"/></div>
      </div>
     </div>

     <div className="sfm-section">
      <h3>Faixa de preço</h3>
      <div className="sfm-price-row">
       <label>Mínimo<div className="sfm-price-input"><span>R$</span><input inputMode="decimal" value={minPrice} onChange={e=>setMinPrice(e.target.value)} placeholder="0,00"/></div></label>
       <label>Máximo<div className="sfm-price-input"><span>R$</span><input inputMode="decimal" value={maxPrice} onChange={e=>setMaxPrice(e.target.value)} placeholder="Sem limite"/></div></label>
      </div>
     </div>

     <p className="sfm-note"><Building2 aria-hidden="true"/>Mostramos apenas opções realmente cadastradas no catálogo.</p>
    </div>

    <div className="sfm-col sfm-col--stores">
     <div className="sfm-section sfm-section--stores">
      <div className="sfm-section__head">
       <h3>Estabelecimentos{selectedStores.length>0&&<b className="sfm-count">{selectedStores.length}</b>}</h3>
       {selectedStores.length>0&&<button type="button" className="sfm-linkbtn" onClick={clearStores}>Limpar seleção</button>}
      </div>
      <div className="sfm-store-search"><Search aria-hidden="true"/><input value={storeQuery} onChange={e=>setStoreQuery(e.target.value)} placeholder="Buscar estabelecimento ou bairro…" aria-label="Buscar estabelecimento"/></div>
      <div className="sfm-store-list" role="group" aria-label="Estabelecimentos">
       {filteredStores.length===0&&<p className="sfm-store-empty">Nenhum estabelecimento encontrado.</p>}
       {filteredStores.map(s=>{
        const id=String(s.id);
        const checked=selectedStores.includes(id);
        return <label className={`sfm-store-row${checked?" is-checked":""}`} key={id}>
         <input type="checkbox" checked={checked} onChange={()=>toggleStore(id)}/>
         <span className="sfm-store-row__box"><Check aria-hidden="true"/></span>
         <span className="sfm-store-row__copy"><strong>{s.name}</strong><small>{s.neighborhood||"Feijó · AC"} · {intBr.format(s.products||0)} {s.products===1?"produto":"produtos"}</small></span>
        </label>;
       })}
      </div>
     </div>
    </div>
   </div>

   <footer className="sfm-foot">
    <button type="button" className="sfm-clear" onClick={onClearAll}><RotateCcw aria-hidden="true"/> Limpar tudo</button>
    <button type="button" className="sfm-apply" onClick={onApply}>Ver {intBr.format(resultCount)} {resultCount===1?"resultado":"resultados"}</button>
   </footer>
  </section>
 </div>;
}

const SORTS:SortMode[]=["relevance","recent","lowest","highest","name","stores"];
const priceOf=(product:Product)=>product.minPrice>0?product.minPrice:Number.POSITIVE_INFINITY;
const amount=(value:string)=>{const parsed=Number(value.replace(",","."));return Number.isFinite(parsed)&&parsed>0?parsed:0};
const byName=(a:Product,b:Product)=>a.name.localeCompare(b.name,"pt-BR");

/**
 * Página de resultados. O termo e os filtros vivem só na URL: link
 * compartilhado, "voltar", menu e a busca do cabeçalho mostram sempre a mesma
 * lista, sem estado paralelo para sair de sincronia.
 */
export function SearchDiscovery2026(){
  const location=useLocation();
  const isGuest=useIsGuest();
  const[params,setParams]=useSearchParams();
  const[catalog,setCatalog]=useState<CatalogPayload|null>(getCachedSectorCatalog);
  const[loading,setLoading]=useState(!catalog);
  const[failed,setFailed]=useState(false);
  const[attempt,setAttempt]=useState(0);
  const[filtersOpen,setFiltersOpen]=useState(false);
  const[selectedProduct,setSelectedProduct]=useState<Product|null>(null);
  const[catalogView,setCatalogView]=useCatalogView();
  const lastTrigger=useRef<HTMLElement|null>(null);
  const topRef=useRef<HTMLHeadingElement>(null);

  useEffect(()=>{
    let active=true;
    fetchSectorCatalog(attempt>0)
      .then(data=>{if(active){setCatalog(data);setFailed(false)}})
      .catch(()=>{if(active)setFailed(true)})
      .finally(()=>{if(active)setLoading(false)});
    return()=>{active=false};
  },[attempt]);

  const term=(params.get("q")??"").trim();
  const activeSector=getMarketplaceSector(params.get("setor"));
  const sector=(activeSector?.id??"all") as MarketplaceSectorId;
  const storesParam=params.get("lojas")??params.get("loja")??"";
  const neighborhood=params.get("bairro")??"all";
  const minPrice=params.get("min")??"";
  const maxPrice=params.get("max")??"";
  const categoryParam=params.get("categoria")??"all";
  const sortParam=params.get("ordem") as SortMode|null;

  /** Muda filtros numa única troca de URL; mexer em filtro volta à página 1. */
  const patch=(changes:Record<string,string>,keepPage=false)=>{
    const next=new URLSearchParams(params);
    if(!keepPage)next.delete("pagina");
    for(const[key,value]of Object.entries(changes)){
      if(value&&value!=="all")next.set(key,value);else next.delete(key);
      if(key==="lojas")next.delete("loja");
    }
    setParams(next,{replace:true});
  };

  const stores=useMemo(()=>{
    if(!catalog)return[];
    if(!activeSector)return[...catalog.stores].filter(store=>(store.products||0)>0).sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"));
    return sectorStores(catalog,activeSector).map(item=>item.store);
  },[catalog,activeSector]);
  const categories=useMemo(()=>{
    if(!catalog)return[];
    const source=activeSector?catalog.products.filter(product=>productHasSectorOffer(product,catalog,activeSector)):catalog.products;
    return dedupeCategories(source.map(product=>product.category));
  },[catalog,activeSector]);
  const neighborhoods=useMemo(()=>Array.from(new Set(stores.map(store=>store.neighborhood).filter(Boolean))).sort((a,b)=>a.localeCompare(b,"pt-BR")),[stores]);
  const topCategories=useMemo(()=>{
    const counts=new Map<string,number>();
    for(const product of catalog?.products??[]){const key=categoryKey(product.category);if(key)counts.set(key,(counts.get(key)??0)+1)}
    return[...categories].sort((a,b)=>(counts.get(categoryKey(b))??0)-(counts.get(categoryKey(a))??0)).slice(0,14);
  },[catalog,categories]);

  // Filtro que não existe (link antigo, loja fora do tipo escolhido) é ignorado.
  const category=categoryParam==="all"?"all":categories.find(item=>categoryKey(item)===categoryKey(categoryParam))??(catalog?"all":categoryParam);
  const selectedStores=useMemo(()=>{
    const valid=new Set(stores.map(store=>String(store.id)));
    return storesParam.split(",").filter(id=>valid.has(id));
  },[storesParam,stores]);

  const activeFilters=[sector!=="all",selectedStores.length>0,category!=="all",neighborhood!=="all",Boolean(minPrice),Boolean(maxPrice)].filter(Boolean).length;
  const browsing=!term&&activeFilters===0;
  const defaultSort:SortMode=browsing?"recent":"relevance";
  const sort=sortParam&&SORTS.includes(sortParam)?sortParam:defaultSort;

  const base=useMemo(()=>{
    if(!catalog)return{items:[] as Product[],exact:0,corrected:null as string|null};
    if(term)return shopSearch(catalog.products,term);
    const items=dedupeEquivalentProducts(catalog.products);
    return{items,exact:items.length,corrected:null};
  },[catalog,term]);

  const{results,exact}=useMemo(()=>{
    if(!catalog)return{results:[] as Product[],exact:0};
    const min=amount(minPrice),max=amount(maxPrice);
    const storeIds=selectedStores.length?new Set(selectedStores):null;
    const keep=(product:Product)=>{
      if(activeSector&&!productHasSectorOffer(product,catalog,activeSector))return false;
      if(storeIds&&!storeIds.has(String(product.establishmentId))&&!product.offers?.some(offer=>storeIds.has(String(offer.establishmentId))))return false;
      if(category!=="all"&&categoryKey(product.category)!==categoryKey(category))return false;
      if(neighborhood!=="all"&&normalize(product.neighborhood||"")!==normalize(neighborhood)&&!product.offers?.some(offer=>normalize(offer.neighborhood||"")===normalize(neighborhood)))return false;
      return!(min&&product.minPrice<min)&&!(max&&product.minPrice>max);
    };
    const same=base.items.slice(0,base.exact).filter(keep);
    const related=base.items.slice(base.exact).filter(keep);
    const all=[...same,...related];
    // Do menor para o maior preço, com o produto procurado antes dos parecidos.
    if(sort==="relevance")return{results:term?all:all.sort((a,b)=>priceOf(a)-priceOf(b)||byName(a,b)),exact:same.length};
    if(sort==="recent")all.sort((a,b)=>productRecency(b)-productRecency(a)||priceOf(a)-priceOf(b));
    else if(sort==="lowest")all.sort((a,b)=>priceOf(a)-priceOf(b));
    else if(sort==="highest")all.sort((a,b)=>b.minPrice-a.minPrice);
    else if(sort==="name")all.sort(byName);
    else all.sort((a,b)=>(b.storeCount||0)-(a.storeCount||0)||priceOf(a)-priceOf(b));
    return{results:all,exact:all.length};
  },[catalog,base,term,activeSector,selectedStores,category,neighborhood,minPrice,maxPrice,sort]);

  const matchedStores=useMemo(()=>catalog&&term?searchStores(catalog.stores,term,3):[],[catalog,term]);

  // Alimenta "produtos mais buscados": espera a pessoa parar de digitar para
  // não registrar cada letra como uma busca.
  useEffect(()=>{
    if(!term)return;
    const timer=window.setTimeout(()=>trackSearch(term),900);
    return()=>window.clearTimeout(timer);
  },[term]);

  const pageCount=Math.max(1,Math.ceil(results.length/PAGE_SIZE));
  const page=Math.min(pageCount,Math.max(1,Math.trunc(Number(params.get("pagina")))||1));
  const start=(page-1)*PAGE_SIZE;
  const visible=results.slice(start,isGuest?start+FREE_PREVIEW_LIMIT+3:start+PAGE_SIZE);
  const lockedCount=isGuest?Math.max(0,results.length-FREE_PREVIEW_LIMIT):0;
  const here=encodeURIComponent(`${location.pathname}${location.search}`);
  const signupHref=`/cadastro?redirect=${here}`;
  const dividerAt=sort==="relevance"&&exact>0&&exact<results.length?exact-start:-1;

  const setPage=(next:number)=>{
    patch({pagina:next>1?String(next):""},true);
    topRef.current?.scrollIntoView({block:"start"});
  };
  const clearFilters=()=>setParams(term?{q:term}:{},{replace:true});
  const openProduct=(product:Product,trigger:HTMLElement)=>{lastTrigger.current=trigger;setSelectedProduct(product)};
  const closeProduct=useCallback(()=>{setSelectedProduct(null);window.setTimeout(()=>lastTrigger.current?.focus(),0)},[]);
  const closeFilters=useCallback(()=>setFiltersOpen(false),[]);

  const shownTerm=base.corrected??term;
  const title=term?`Resultados para “${shownTerm}”`:category!=="all"?formatCategoryLabel(category):browsing?"Todos os produtos":"Produtos filtrados";
  const chips=([
    activeSector&&{label:activeSector.shortLabel,clear:{setor:""}},
    category!=="all"&&{label:formatCategoryLabel(category),clear:{categoria:""}},
    ...selectedStores.map(id=>({label:stores.find(store=>String(store.id)===id)?.name??"Loja",clear:{lojas:selectedStores.filter(other=>other!==id).join(",")}})),
    neighborhood!=="all"&&{label:neighborhood,clear:{bairro:""}},
    amount(minPrice)>0&&{label:`A partir de ${brl.format(amount(minPrice))}`,clear:{min:""}},
    amount(maxPrice)>0&&{label:`Até ${brl.format(amount(maxPrice))}`,clear:{max:""}},
  ] as Array<{label:string;clear:Record<string,string>}|false|null|undefined>).filter(chip=>!!chip);

  return <div className="pcs-page pcs-results">
    <PublicHeader current="search"/>
    <main id="conteudo-principal" className="pcs-wrap">
      <nav className="pcs-chips" aria-label="Categorias">
        <button type="button" aria-pressed={category==="all"} onClick={()=>patch({categoria:""})}>Todas</button>
        {topCategories.map(item=><button type="button" key={item} aria-pressed={item===category} onClick={()=>patch({categoria:item===category?"":item})}>{formatCategoryLabel(item)}</button>)}
      </nav>

      <div className="pcs-results__head">
        <div>
          <h1 ref={topRef}>{title}</h1>
          <p role="status">{loading&&!catalog?"Carregando os produtos…":<>
            {intBr.format(results.length)} {results.length===1?"produto":"produtos"}
            {base.corrected&&<>. Não achamos “{term}”, então mostramos <strong>{base.corrected}</strong>.</>}
          </>}</p>
        </div>
        <div className="pcs-results__tools">
          <button type="button" className="pcs-btn pcs-btn--quiet" aria-haspopup="dialog" onClick={()=>setFiltersOpen(true)}><SlidersHorizontal aria-hidden="true"/> Filtrar{activeFilters>0&&<b>{activeFilters}</b>}</button>
          <label className="pcs-sort"><span className="sr-only">Ordenar por</span>
            <select value={sort} onChange={event=>patch({ordem:event.target.value===defaultSort?"":event.target.value})}>
              {SORT_OPTIONS.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}
            </select><ChevronDown aria-hidden="true"/>
          </label>
          <CatalogViewToggle value={catalogView} onChange={setCatalogView}/>
        </div>
      </div>

      {chips.length>0&&<div className="pcs-applied" role="group" aria-label="Filtros aplicados">
        {chips.map(chip=><button type="button" key={chip.label} aria-label={`Remover filtro ${chip.label}`} onClick={()=>patch(chip.clear)}>{chip.label} <X aria-hidden="true"/></button>)}
        <button type="button" className="is-clear" onClick={clearFilters}>Limpar filtros</button>
      </div>}

      {matchedStores.length>0&&page===1&&<ul className="pcs-found-stores" aria-label="Lojas encontradas">
        {matchedStores.map(store=><li key={store.id}><Link to={`/estabelecimento/${store.slug}`}><Store aria-hidden="true"/><span><strong>{readableName(store.name)}</strong><small>Ver a loja, {intBr.format(store.products)} produtos</small></span><ArrowRight aria-hidden="true"/></Link></li>)}
      </ul>}

      {loading&&!catalog?<div className="pcs-grid" data-view={catalogView} aria-busy="true">{Array.from({length:10},(_,index)=><ProductCardSkeleton key={index}/>)}</div>
      :!catalog&&failed?<div className="pcs-nothing"><PackageSearch aria-hidden="true"/><h2>Não foi possível carregar os produtos</h2><p>Confira sua internet e tente de novo.</p><button type="button" className="pcs-btn" onClick={()=>{setLoading(true);setAttempt(value=>value+1)}}>Tentar de novo</button></div>
      :results.length===0?<div className="pcs-nothing"><PackageSearch aria-hidden="true"/><h2>Nenhum produto encontrado</h2>
        <p>{activeFilters?"Os filtros aplicados não deixaram nenhum produto na lista.":"Tente só o nome do produto, como “arroz” ou “sabão”, sem a marca."}</p>
        {activeFilters>0?<button type="button" className="pcs-btn" onClick={clearFilters}>Limpar filtros</button>:<Link className="pcs-btn" to="/buscar">Ver todos os produtos</Link>}</div>
      :<>
        <div className="pcs-grid" data-view={catalogView}>
          {visible.map((product,index)=><Fragment key={product.id}>
            {index===dividerAt&&<h2 className="pcs-grid__divider">Outros produtos com “{shownTerm}”</h2>}
            <ProductCard product={product} onOpen={openProduct} lockedTo={isGuest&&index>=FREE_PREVIEW_LIMIT?signupHref:undefined} eager={index<6}/>
          </Fragment>)}
        </div>
        {lockedCount>0?<div className="pcs-gate"><LockKeyhole aria-hidden="true"/><span>Crie uma conta gratuita para ver {lockedCount===1?"mais 1 preço":`mais ${intBr.format(lockedCount)} preços`} desta busca.</span><Link className="pcs-btn" to={signupHref}>Criar conta grátis</Link><Link to={`/login?redirect=${here}`}>Já tenho conta</Link></div>
        :pageCount>1&&<nav className="pcs-pages" aria-label="Páginas de resultados">
          <span>{intBr.format(start+1)} a {intBr.format(Math.min(start+PAGE_SIZE,results.length))} de {intBr.format(results.length)}</span>
          <div>
            <button type="button" disabled={page===1} onClick={()=>setPage(page-1)} aria-label="Página anterior"><ChevronLeft aria-hidden="true"/></button>
            {Array.from({length:pageCount},(_,index)=>index+1).filter(number=>number===1||number===pageCount||Math.abs(number-page)<=1).map((number,index,list)=><Fragment key={number}>
              {index>0&&number-list[index-1]>1&&<i aria-hidden="true">…</i>}
              <button type="button" aria-current={number===page?"page":undefined} aria-label={`Página ${number}`} onClick={()=>setPage(number)}>{number}</button>
            </Fragment>)}
            <button type="button" disabled={page===pageCount} onClick={()=>setPage(page+1)} aria-label="Próxima página"><ChevronRight aria-hidden="true"/></button>
          </div>
        </nav>}
      </>}
    </main>
    <PublicFooter/><AppDock current="search"/>
    <div className="search26-page pcs-dialogs">
      {filtersOpen&&<SearchFiltersModal
        stores={stores} sector={sector} setSector={value=>patch({setor:value,lojas:""})}
        selectedStores={selectedStores} toggleStore={id=>patch({lojas:(selectedStores.includes(id)?selectedStores.filter(other=>other!==id):[...selectedStores,id]).join(",")})} clearStores={()=>patch({lojas:""})}
        category={category} setCategory={value=>patch({categoria:value})} categories={categories}
        neighborhood={neighborhood} setNeighborhood={value=>patch({bairro:value})} neighborhoods={neighborhoods}
        minPrice={minPrice} setMinPrice={value=>patch({min:value})} maxPrice={maxPrice} setMaxPrice={value=>patch({max:value})}
        sort={sort} setSort={value=>patch({ordem:value===defaultSort?"":value})}
        activeFilters={activeFilters} resultCount={results.length}
        onApply={closeFilters} onClose={closeFilters} onClearAll={clearFilters}
      />}
      {selectedProduct&&<ProductComparisonModal product={selectedProduct} onClose={closeProduct}/>}
    </div>
  </div>;
}
