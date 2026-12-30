import {
  ArrowLeft, Building2, Heart, Home, LayoutGrid, ListChecks, Menu, Moon, Search, ShoppingBasket, Sparkles, Store, Sun, UserRound, X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { OnlinePresence } from "../components/OnlinePresence";
import { HeaderRadioPlayer } from "../components/PersistentRadio";
import { businessGroups } from "../data/businessTaxonomy";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import { useSiteTheme } from "../hooks/useSiteTheme";
import { prefetchRoute } from "../lib/routePrefetch";
import { SearchBar } from "./SearchBar";
import { useBasketCount, useSignedIn } from "./session";
import "./shop.css";

const under = (pathname: string, paths: string[]) => paths.some(path => pathname === path || pathname.startsWith(`${path}/`));

const NAV = [
  { to: "/", label: "Início", icon: Home, match: (path: string) => path === "/" },
  { to: "/explorar", label: "Categorias", icon: LayoutGrid, match: (path: string) => under(path, ["/explorar", ...businessGroups.map(group => group.href)]) },
  { to: "/estabelecimentos", label: "Estabelecimentos", icon: Store, match: (path: string) => under(path, ["/estabelecimentos", "/estabelecimento", "/loja"]) },
  { to: "/cesta-basica", label: "Lista de compras", icon: ShoppingBasket, match: (path: string) => under(path, ["/cesta", "/cesta-basica"]) },
  { to: "/minha-lista", label: "Minha lista", icon: ListChecks, match: (path: string) => under(path, ["/minha-lista", "/minhas-listas", "/lista"]) },
  { to: "/cesta-inteligente", label: "Cesta inteligente", icon: Sparkles, match: (path: string) => under(path, ["/cesta-inteligente"]) },
];

function ThemeToggle({ withLabel = false }: { withLabel?: boolean }) {
  const { theme, toggleTheme } = useSiteTheme();
  const dark = theme === "dark";
  return (
    <button type="button" className={withLabel ? "pcs-menu__row" : "pcs-header__icon"} onClick={toggleTheme} aria-pressed={dark}
      aria-label={dark ? "Trocar para o tema claro" : "Trocar para o tema escuro"} title={dark ? "Tema claro" : "Tema escuro"}>
      {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
      {withLabel && <span>{dark ? "Usar tema claro" : "Usar tema escuro"}</span>}
    </button>
  );
}

/** Cabeçalho único do site: marca, busca sempre à vista e atalhos da conta. */
export function ShopHeader({ back = false }: { back?: boolean }) {
  const [menu, setMenu] = useState(false);
  const { pathname } = useLocation();
  const [lastPath, setLastPath] = useState(pathname);
  const navigate = useNavigate();
  const signedIn = useSignedIn();
  const basket = useBasketCount();
  if (lastPath !== pathname) { setLastPath(pathname); setMenu(false); }

  useBodyScrollLock(menu);
  useEffect(() => {
    document.body.classList.toggle("pc-menu-open", menu);
    if (!menu) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setMenu(false); };
    window.addEventListener("keydown", close);
    return () => { window.removeEventListener("keydown", close); document.body.classList.remove("pc-menu-open"); };
  }, [menu]);

  const warm = (path: string) => ({ onMouseEnter: () => prefetchRoute(path), onFocus: () => prefetchRoute(path), onTouchStart: () => prefetchRoute(path) });
  const closeMenu = () => setMenu(false);

  return (
    <header className="pcs-header">
      <div className="pcs-header__bar">
        {back && (
          <button type="button" className="pcs-header__icon pcs-header__back" aria-label="Voltar para a página anterior" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))}>
            <ArrowLeft aria-hidden="true" />
          </button>
        )}
        <Link className="pcs-header__brand" to="/" aria-label="Preço Certo, página inicial">
          <img src="/preco-certo-mark.svg?v=17" alt="" width="36" height="36" />
          <span><strong>Preço Certo</strong><small>Feijó, Acre</small></span>
        </Link>

        <SearchBar />

        <div className="pcs-header__tools">
          <span className="pcs-header__wide"><ThemeToggle /></span>
          <Link className="pcs-header__icon pcs-header__wide" to="/favoritos" aria-label="Favoritos" title="Favoritos" {...warm("/favoritos")}><Heart aria-hidden="true" /></Link>
          <Link className="pcs-header__icon" to="/cesta-basica" aria-label={basket ? `Minha cesta, ${basket} ${basket === 1 ? "item" : "itens"}` : "Minha cesta"} title="Minha cesta" {...warm("/cesta")}>
            <ShoppingBasket aria-hidden="true" />{basket > 0 && <b>{basket > 99 ? "99+" : basket}</b>}
          </Link>
          {!signedIn && <Link className="pcs-header__login" to="/login">Entrar</Link>}
          {!signedIn && <Link className="pcs-header__signup pcs-header__wide" to="/cadastro">Criar conta</Link>}
          {/* O cartão da conta (UserAccountHub) entra aqui quando há sessão. */}
          <div className="pcs-header__account" />
          <button type="button" className="pcs-header__icon pcs-header__menu" aria-label={menu ? "Fechar menu" : "Abrir menu"} aria-expanded={menu} aria-controls="pcs-menu" onClick={() => setMenu(value => !value)}>
            {menu ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div className="pcs-header__sub">
        <nav aria-label="Navegação principal">
          {NAV.map(({ to, label, match }) => <Link key={to} to={to} aria-current={match(pathname) ? "page" : undefined} {...warm(to)}>{label}</Link>)}
        </nav>
        <div className="pcs-header__live"><OnlinePresence /><HeaderRadioPlayer /></div>
      </div>

      {menu && <>
        <button type="button" className="pcs-menu__scrim" aria-label="Fechar menu" onClick={closeMenu} />
        <nav id="pcs-menu" className="pcs-menu" aria-label="Menu">
          <header><strong>Menu</strong><button type="button" className="pcs-header__icon" aria-label="Fechar menu" onClick={closeMenu}><X aria-hidden="true" /></button></header>
          <Link className="pcs-menu__row pcs-menu__row--account" to={signedIn ? "/minha-conta" : "/login"} onClick={closeMenu}>
            <UserRound aria-hidden="true" /><span>{signedIn ? "Minha conta" : "Entrar ou criar conta"}</span>
          </Link>
          {NAV.map(({ to, label, icon: Icon, match }) => (
            <Link key={to} className="pcs-menu__row" to={to} aria-current={match(pathname) ? "page" : undefined} onClick={closeMenu}><Icon aria-hidden="true" /><span>{label}</span></Link>
          ))}
          <Link className="pcs-menu__row" to="/buscar" onClick={closeMenu}><Search aria-hidden="true" /><span>Todos os produtos</span></Link>
          <Link className="pcs-menu__row" to="/favoritos" onClick={closeMenu}><Heart aria-hidden="true" /><span>Meus favoritos</span></Link>
          <hr />
          <Link className="pcs-menu__row" to="/lojista" onClick={closeMenu}><Building2 aria-hidden="true" /><span>Para negócios</span></Link>
          <ThemeToggle withLabel />
          <div className="pcs-menu__radio"><HeaderRadioPlayer /><OnlinePresence /></div>
        </nav>
      </>}
    </header>
  );
}
