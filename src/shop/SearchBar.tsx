import { ArrowRight, History, LoaderCircle, Lock, Search, Store, X } from "lucide-react";
import { type FormEvent, type KeyboardEvent, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import type { CatalogPayload } from "../data/catalog";
import { fetchSectorCatalog, getCachedSectorCatalog } from "../data/sectorCatalog";
import { readableName } from "../lib/displayName";
import { searchStores, shopSearch } from "../lib/shopSearch";
import { ProductPhoto } from "./ProductPhoto";
import { clearRecentSearches, readRecentSearches, saveRecentSearch } from "./recentSearches";
import { useIsGuest } from "./useIsGuest";
import "./shop.css";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const integer = new Intl.NumberFormat("pt-BR");
const POPULAR = ["Arroz", "Feijão", "Café", "Leite", "Óleo", "Açúcar", "Frango", "Sabão em pó"];
const SHOWN = 6;

const searchHref = (term: string) => `/buscar?q=${encodeURIComponent(term.trim())}`;

/**
 * Busca do site, sempre no cabeçalho. Fora de /buscar mostra sugestões
 * enquanto a pessoa digita; dentro de /buscar ela É a busca: o que se digita
 * muda a lista da página na hora.
 */
export function SearchBar() {
  const listId = useId();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const onResults = pathname === "/buscar";
  const urlTerm = onResults ? new URLSearchParams(search).get("q") ?? "" : "";
  const place = `${pathname}\n${urlTerm}`;

  const rootRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(urlTerm);
  const [seenPlace, setSeenPlace] = useState(place);
  const [sent, setSent] = useState(urlTerm);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [recent, setRecent] = useState<string[]>([]);
  const [catalog, setCatalog] = useState<CatalogPayload | null>(getCachedSectorCatalog);
  const [failed, setFailed] = useState(false);
  const guest = useIsGuest();

  // Mudou de página ou de termo na URL (voltar, link, sugestão): o campo
  // acompanha, menos quando a mudança é eco do que acabou de ser digitado.
  if (place !== seenPlace) {
    setSeenPlace(place);
    if (urlTerm !== sent || !onResults || !seenPlace.startsWith("/buscar\n")) { setText(urlTerm); setSent(urlTerm); setOpen(false); setActive(-1); }
  }

  const term = useDeferredValue(text.trim());
  const found = useMemo(() => {
    if (!open || onResults || !catalog || term.length < 2) return null;
    return { ...shopSearch(catalog.products, term), stores: searchStores(catalog.stores, term, 2) };
  }, [open, onResults, catalog, term]);

  const options = useMemo(() => {
    if (!found) return [];
    return [
      ...found.items.slice(0, SHOWN).map(product => ({ kind: "product" as const, href: `/produto/${product.slug || product.id}`, product })),
      ...found.stores.map(store => ({ kind: "store" as const, href: `/estabelecimento/${store.slug}`, store })),
      ...(found.items.length ? [{ kind: "all" as const, href: searchHref(found.corrected ?? term) }] : []),
    ];
  }, [found, term]);

  const loadCatalog = () => {
    setFailed(false);
    fetchSectorCatalog().then(setCatalog).catch(() => setFailed(true));
  };

  const go = (value: string) => {
    const next = value.trim();
    setOpen(false);
    setActive(-1);
    inputRef.current?.blur();
    if (!next) { if (!onResults) navigate("/buscar"); return; }
    saveRecentSearch(next);
    if (onResults) {
      setText(next); setSent(next);
      const params = new URLSearchParams(search);
      params.set("q", next);
      navigate(`/buscar?${params}`, { replace: true });
    } else navigate(searchHref(next));
  };

  // Em /buscar a lista acompanha a digitação, com uma pequena pausa.
  useEffect(() => {
    if (!onResults || text.trim() === urlTerm || text.trim() === sent) return;
    const timer = window.setTimeout(() => {
      const next = text.trim();
      setSent(next);
      const params = new URLSearchParams(search);
      if (next) params.set("q", next); else params.delete("q");
      navigate(`/buscar${params.size ? `?${params}` : ""}`, { replace: true });
    }, 220);
    return () => window.clearTimeout(timer);
  }, [onResults, text, urlTerm, sent, search, navigate]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!rootRef.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  useEffect(() => {
    const shortcut = (event: globalThis.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); inputRef.current?.focus(); inputRef.current?.select(); }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  const focus = () => {
    if (!catalog) loadCatalog();
    if (onResults) return;
    setRecent(readRecentSearches());
    setOpen(true);
  };

  const keys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") { setOpen(false); setActive(-1); return; }
    if (!options.length || !open) return;
    if (event.key === "ArrowDown") { event.preventDefault(); setActive(index => (index + 1) % options.length); }
    if (event.key === "ArrowUp") { event.preventDefault(); setActive(index => (index <= 0 ? options.length - 1 : index - 1)); }
  };

  const choose = () => { saveRecentSearch(text); setOpen(false); setActive(-1); inputRef.current?.blur(); };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const picked = open ? options[active] : undefined;
    if (picked) { choose(); navigate(picked.href); return; }
    go(text);
  };

  const typed = text.trim().length >= 2;
  const showPanel = open && !onResults;
  const optionProps = (index: number) => ({
    id: `${listId}-${index}`, role: "option", "aria-selected": active === index, tabIndex: -1,
    className: active === index ? "is-active" : undefined, onClick: choose,
  });

  return (
    <form ref={rootRef} className={`pcs-search${showPanel ? " is-open" : ""}`} role="search" action="/buscar" onSubmit={submit}>
      <div className="pcs-search__field">
        <Search aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          name="q"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Produto, marca ou loja"
          aria-label="Buscar produto, marca ou loja"
          role="combobox"
          aria-expanded={showPanel && options.length > 0}
          aria-controls={`${listId}-list`}
          aria-autocomplete="list"
          aria-activedescendant={showPanel && active >= 0 ? `${listId}-${active}` : undefined}
          value={text}
          onChange={event => { setText(event.target.value); setActive(-1); if (!onResults) setOpen(true); }}
          onFocus={focus}
          onClick={() => { if (!onResults) setOpen(true); }}
          onKeyDown={keys}
        />
        {text && (
          <button type="button" className="pcs-search__clear" aria-label="Limpar busca" onClick={() => { setText(""); setActive(-1); inputRef.current?.focus(); }}>
            <X aria-hidden="true" />
          </button>
        )}
        <button type="submit" className="pcs-search__go">Buscar</button>
      </div>

      {showPanel && (
        <div className="pcs-suggest">
          {!typed ? (
            <div className="pcs-suggest__start">
              {recent.length > 0 && (
                <section>
                  <header><h2>Suas buscas recentes</h2><button type="button" onClick={() => { clearRecentSearches(); setRecent([]); }}>Limpar</button></header>
                  <ul className="pcs-suggest__recent">
                    {recent.map(item => <li key={item}><button type="button" onClick={() => go(item)}><History aria-hidden="true" /> {item}</button></li>)}
                  </ul>
                </section>
              )}
              <section>
                <header><h2>Mais procurados</h2></header>
                <ul className="pcs-suggest__terms">
                  {POPULAR.map(item => <li key={item}><button type="button" onClick={() => go(item)}>{item}</button></li>)}
                </ul>
              </section>
            </div>
          ) : !catalog ? (
            <p className="pcs-suggest__state" role="status">
              {failed
                ? <>Não foi possível carregar os produtos. <button type="button" onClick={loadCatalog}>Tentar de novo</button></>
                : <><LoaderCircle className="pcs-spin" aria-hidden="true" /> Carregando produtos…</>}
            </p>
          ) : (
            <>
              {found?.corrected && <p className="pcs-suggest__note" role="status">Mostrando resultados para <strong>{found.corrected}</strong></p>}
              {found && !options.length && <p className="pcs-suggest__state" role="status">Nada encontrado para “{term}”. Tente só o nome do produto, como “arroz”.</p>}
              <div id={`${listId}-list`} role="listbox" aria-label="Sugestões" className="pcs-suggest__list">
                {options.map((option, index) => option.kind === "product" ? (
                  <Link key={option.href} to={option.href} {...optionProps(index)}>
                    <ProductPhoto product={option.product} eager />
                    <span className="pcs-suggest__copy">
                      <strong>{readableName(option.product.name)}</strong>
                      <small>{option.product.storeCount > 1 ? `Menor preço de ${option.product.storeCount} lojas · ` : ""}{readableName(option.product.establishment)}</small>
                    </span>
                    {guest ? <Lock className="pcs-suggest__lock" aria-label="Entre para ver o preço" /> : <b>{brl.format(option.product.minPrice)}</b>}
                  </Link>
                ) : option.kind === "store" ? (
                  <Link key={option.href} to={option.href} {...optionProps(index)}>
                    <span className="pcs-suggest__icon"><Store aria-hidden="true" /></span>
                    <span className="pcs-suggest__copy"><strong>{readableName(option.store.name)}</strong><small>Loja · {integer.format(option.store.products)} produtos</small></span>
                    <ArrowRight aria-hidden="true" />
                  </Link>
                ) : (
                  <Link key="all" to={option.href} {...optionProps(index)} data-all="">
                    Ver {found!.items.length === 1 ? "o resultado" : `todos os ${integer.format(found!.items.length)} resultados`} <ArrowRight aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </form>
  );
}
