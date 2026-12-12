import {
  ChevronRight,
  Heart,
  House,
  LayoutGrid,
  Menu,
  Moon,
  Search,
  ShoppingBasket,
  Store,
  Sun,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import type { Product } from "../../data/catalog";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";
import { useSiteTheme } from "../../hooks/useSiteTheme";
import { HeaderRadioPlayer } from "../PersistentRadio";
import { OnlinePresence } from "../OnlinePresence";
import { prefetchRoute } from "../../lib/routePrefetch";
import { useCurrentProfile } from "../UserAccountExperience";
import { LiveProductSearch } from "./LiveProductSearch";
import "./HeaderPro2026.css";

function HeaderThemeToggle() {
  const { theme, toggleTheme } = useSiteTheme();
  const dark = theme === "dark";
  // Ícone do modo já ativo (lua = escuro, sol = claro) + fundo colorido
  // (âmbar/azul) indicando visualmente qual opção está selecionada.
  return (
    <button
      className="pcx-header__theme"
      type="button"
      data-active-theme={dark ? "dark" : "light"}
      onClick={toggleTheme}
      aria-pressed={dark}
      aria-label={dark ? "Tema escuro ativo — trocar para o tema claro" : "Tema claro ativo — trocar para o tema escuro"}
    >
      {dark ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
    </button>
  );
}

const navItems = [
  { to: "/estabelecimentos", label: "Estabelecimentos", icon: Store },
  { to: "/explorar", label: "Categorias", icon: LayoutGrid },
] as const;

export function Header({ products = [] }: { products?: Product[] }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(
    () => typeof window !== "undefined" && window.scrollY > 8,
  );
  // A home já tem uma busca completa no hero; mostrar a busca compacta do
  // header ao mesmo tempo (mesma tela, mesmo propósito) confundia qual usar.
  // 420px é uma estimativa de "já passou do hero" — não precisa ser exata,
  // só evitar as duas buscas visíveis juntas na primeira dobra.
  const [pastHero, setPastHero] = useState(
    () => typeof window !== "undefined" && window.scrollY > 420,
  );
  const { pathname } = useLocation();
  const [lastPathname, setLastPathname] = useState(pathname);
  const { profile } = useCurrentProfile();

  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setMenuOpen(false);
  }

  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  useBodyScrollLock(menuOpen);

  useEffect(() => {
    document.body.classList.toggle("pc-menu-open", menuOpen);
    return () => document.body.classList.remove("pc-menu-open");
  }, [menuOpen]);

  useEffect(() => {
    const syncScrolledState = () => {
      setScrolled(window.scrollY > 8);
      setPastHero(window.scrollY > 420);
    };
    syncScrolledState();
    window.addEventListener("scroll", syncScrolledState, { passive: true });
    return () => window.removeEventListener("scroll", syncScrolledState);
  }, []);

  const isCurrent = (to: string) =>
    to === "/"
      ? pathname === "/"
      : pathname === to || pathname.startsWith(`${to}/`);

  return (
    <header
      className={`pcx-header${scrolled ? " is-scrolled" : ""}`}
      data-glass-header="true"
    >
      <div className="pcx-header__bar">
        <Link
          className="pcx-header__brand"
          to="/"
          aria-label="Preço Certo - página inicial"
        >
          <img src="/preco-certo-mark.svg?v=17" alt="" width="34" height="34" />
          <span>
            <strong>Preço Certo</strong>
            <small>Feijó · Acre</small>
          </span>
        </Link>

        {pastHero && (
          <div className="pcx-header__search">
            <LiveProductSearch id="header-search" products={products} compact />
          </div>
        )}

        {menuOpen && (
          <button
            className="pcx-header__scrim"
            type="button"
            aria-label="Fechar menu"
            onClick={() => setMenuOpen(false)}
          />
        )}
        <nav
          id="pcx-navigation"
          className={`pcx-header__nav${menuOpen ? " is-open" : ""}`}
          aria-label="Navegação principal"
        >
          <div className="pcx-header__menu-head">
            <strong>Menu</strong>
            <button type="button" className="pcx-header__menu-close" aria-label="Fechar menu" onClick={() => setMenuOpen(false)}>
              <X aria-hidden="true" />
            </button>
          </div>
          {/* Menu mobile refeito (print de Franc, 2026-12-12): painel na
              altura do conteúdo, grupos com propósito e linhas uniformes.
              No desktop os grupos viram display:contents e só os itens de
              navegação aparecem na barra, como antes. */}
          <div className="pcx-header__menu-group">
            <span className="pcx-header__menu-label">Conta</span>
            {!profile ? (
              <Link className="pcx-header__nav-login" to="/login" onClick={() => setMenuOpen(false)}>
                <span className="pcx-header__menu-icon"><UserRound aria-hidden="true" /></span>
                <span className="pcx-header__menu-text"><strong>Entrar ou criar conta</strong><small>Favoritos, cesta e comparações</small></span>
                <ChevronRight className="pcx-header__menu-chevron" aria-hidden="true" />
              </Link>
            ) : (
              <Link className="pcx-header__nav-login" to="/minha-conta" onClick={() => setMenuOpen(false)}>
                <span className="pcx-header__menu-icon"><UserRound aria-hidden="true" /></span>
                <span className="pcx-header__menu-text"><strong>Minha conta</strong><small>Perfil e preferências</small></span>
                <ChevronRight className="pcx-header__menu-chevron" aria-hidden="true" />
              </Link>
            )}
          </div>
          <div className="pcx-header__menu-group">
            <span className="pcx-header__menu-label">Navegar</span>
            <Link className="pcx-header__nav-mobile-only" to="/" onClick={() => setMenuOpen(false)}>
              <span className="pcx-header__menu-icon"><House aria-hidden="true" /></span>
              <span className="pcx-header__menu-text"><strong>Início</strong></span>
              <ChevronRight className="pcx-header__menu-chevron" aria-hidden="true" />
            </Link>
            <Link className="pcx-header__nav-mobile-only" to="/buscar" onClick={() => setMenuOpen(false)}>
              <span className="pcx-header__menu-icon"><Search aria-hidden="true" /></span>
              <span className="pcx-header__menu-text"><strong>Buscar produtos</strong></span>
              <ChevronRight className="pcx-header__menu-chevron" aria-hidden="true" />
            </Link>
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={isCurrent(item.to) ? "page" : undefined}
                  onClick={() => setMenuOpen(false)}
                  onMouseEnter={() => prefetchRoute(item.to)}
                  onFocus={() => prefetchRoute(item.to)}
                  onTouchStart={() => prefetchRoute(item.to)}
                >
                  <span className="pcx-header__menu-icon"><Icon aria-hidden="true" /></span>
                  <span className="pcx-header__menu-text"><strong>{item.label}</strong></span>
                  <ChevronRight className="pcx-header__menu-chevron" aria-hidden="true" />
                </Link>
              );
            })}
          </div>
          {/* Mobile: rádio, presença, favoritos e cesta saem do topo
              (cabeçalho lotado cortava o botão de favoritos) e vivem aqui
              dentro do menu, sempre inteiros e tocáveis. No desktop este
              bloco fica oculto e os controles seguem na barra. */}
          <div className="pcx-header__menu-extras">
            <span className="pcx-header__menu-label">Minha área</span>
            <Link to="/favoritos" onClick={() => setMenuOpen(false)}>
              <span className="pcx-header__menu-icon"><Heart aria-hidden="true" /></span>
              <span className="pcx-header__menu-text"><strong>Meus favoritos</strong></span>
              <ChevronRight className="pcx-header__menu-chevron" aria-hidden="true" />
            </Link>
            <Link to="/cesta-inteligente" onClick={() => setMenuOpen(false)}>
              <span className="pcx-header__menu-icon"><ShoppingBasket aria-hidden="true" /></span>
              <span className="pcx-header__menu-text"><strong>Minha cesta</strong></span>
              <ChevronRight className="pcx-header__menu-chevron" aria-hidden="true" />
            </Link>
            <div className="pcx-header__menu-radio">
              <HeaderRadioPlayer />
              <OnlinePresence />
            </div>
            <div className="pcx-header__menu-shortcuts" aria-label="Atalhos rápidos">
              <Link to="/buscar?categoria=Mercearia" onClick={() => setMenuOpen(false)}>Mercearia</Link>
              <Link to="/buscar?categoria=Limpeza" onClick={() => setMenuOpen(false)}>Limpeza</Link>
              <Link to="/buscar?categoria=Higiene" onClick={() => setMenuOpen(false)}>Higiene</Link>
              <Link to="/buscar?q=arroz" onClick={() => setMenuOpen(false)}>Arroz</Link>
              <Link to="/buscar?q=caf%C3%A9" onClick={() => setMenuOpen(false)}>Café</Link>
            </div>
          </div>
        </nav>

        {/* Fora de .pcx-header__tools de propósito: no mobile essa faixa vira
            uma linha própria, cheia (nome da rádio/música legível), em vez de
            um círculo espremido entre os outros ícones — ver breakpoint em
            HomeProfessionalRedesign2026.css. */}
        <div className="pcx-header__radio-slot">
          <HeaderRadioPlayer />
        </div>

        <div className="pcx-header__tools" role="group" aria-label="Ações da conta">
          {/* Itens decorativos/opcionais ficam num sub-contêiner com rolagem
              própria: em telas estreitas, o que não cabe rola aqui dentro em
              vez de empurrar tema/menu (controles essenciais, sempre visíveis
              inteiros) para fora da área visível do header. */}
          <div className="pcx-header__tools-scroll">
            {/* O contador existia no projeto mas não aparecia em lugar nenhum: era
                renderizado só dentro do PublicHeader, que a home não usa. */}
            <OnlinePresence />
            <Link className="pcx-header__icon" to="/favoritos" aria-label="Favoritos" title="Favoritos" onMouseEnter={() => prefetchRoute("/favoritos")} onFocus={() => prefetchRoute("/favoritos")}>
              <Heart aria-hidden="true" />
            </Link>
            <Link className="pcx-header__icon" to="/cesta-inteligente" aria-label="Minha cesta" title="Minha cesta">
              <ShoppingBasket aria-hidden="true" />
            </Link>
          </div>
          <HeaderThemeToggle />
          {!profile && (
            <Link className="pcx-header__login" to="/login">
              <UserRound aria-hidden="true" />
              <span>Entrar</span>
            </Link>
          )}
          {!profile && <Link className="pcx-header__signup" to="/cadastro">Criar conta grátis</Link>}

          <button
            className="pcx-header__menu"
            type="button"
            onClick={() => setMenuOpen((value) => !value)}
            aria-expanded={menuOpen}
            aria-controls="pcx-navigation"
            aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
          >
            {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
      </div>
    </header>
  );
}
