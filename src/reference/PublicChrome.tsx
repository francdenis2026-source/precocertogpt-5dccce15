/* Chrome publico: cabecalho, rodape, dock e a barra minima.
 *
 * Estava tudo dentro de ReferenceExperience, junto com as telas de
 * estabelecimentos, login, colaborar e contato. Como praticamente toda pagina
 * do site usa PublicHeader/PublicFooter/AppDock, qualquer rota — inclusive a
 * home, que nao usa nenhuma daquelas telas — carregava as 25 folhas de estilo
 * daquele modulo antes da primeira pintura.
 *
 * Aqui ficam apenas o chrome e o CSS que o chrome precisa. As folhas das telas
 * continuam em ReferenceExperience, que agora entra sob demanda. */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft, BadgeCheck, Building2, Code2, Heart, Info, LayoutDashboard, Mail,
  MapPin, MessageCircle, Moon, Search, ShieldCheck, ShoppingBag, ShoppingBasket,
  Store, Sun, UserRound, X,
} from "lucide-react";
import { prefetchRoute } from "../lib/routePrefetch";
import { useSiteTheme } from "../hooks/useSiteTheme";
import { ShopHeader } from "../shop/ShopHeader";
import "./ReferenceExperience.css";
import "./CompactViewportPages.css";
import "./ReferenceResponsive.css";
import "./CompactShell.css";
import "./TypographyScale.css";
import "./InteractionPolish.css";
import "./DarkThemeRefinement.css";
import "./ProductCardRefinement.css";
import "./MobileAppRefinement.css";
import "./HomepageCompactDensity.css";
import "./Chrome2026.css";
import "./ReferencePagesMore.css";
import "./MinimalTopBar.css";
import "./PublicChromeRedesign2026.css";

export function Brand({ inverse = false }: { inverse?: boolean }) {
  return <Link className="ref-brand" to="/" aria-label="PreçoCerto, início">
    {inverse
      ? <img className="ref-brand__inverse" src="/logo-preco-certo-inversa.svg?v=17" alt="PreçoCerto" />
      : <><img className="ref-brand__light" src="/logo-preco-certo.svg?v=17" alt="PreçoCerto" /><img className="ref-brand__dark" src="/logo-preco-certo-inversa.svg?v=17" alt="" aria-hidden="true" /></>}
    <span>FEIJÓ · ACRE</span>
  </Link>;
}

export type FooterPanel = "contato" | "desenvolvedor" | null;

export function FooterInfoDialogs({ open, onClose }: { open: FooterPanel; onClose: () => void }) {
  const dialogRef = useRef<HTMLElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const dialog = dialogRef.current;
    const focusables = () => Array.from(dialog?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])') || []);
    window.requestAnimationFrame(() => focusables()[0]?.focus());
    const manageKeyboard = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); onClose(); return; }
      if (event.key !== "Tab") return;
      const items = focusables();
      if (!items.length) { event.preventDefault(); dialog?.focus(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", manageKeyboard);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", manageKeyboard);
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="pc-dev-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      {open === "contato"
        ? <section ref={dialogRef} className="pc-contact-dialog" role="dialog" aria-modal="true" aria-labelledby="pc-contact-title" tabIndex={-1}>
            <button className="pc-dev-close" type="button" aria-label="Fechar contato" onClick={onClose}><X /></button>
            <span className="pc-contact-icon"><Mail aria-hidden="true" /></span>
            <div className="pc-contact-copy"><small>CANAL OFICIAL</small><h2 id="pc-contact-title">Fale com o PreçoCerto</h2><p>Dúvidas, sugestões, parcerias, informações sobre lojas virtuais ou suporte à plataforma.</p></div>
            <a className="pc-contact-email" href="mailto:precocerto-fj@proton.me"><Mail /> <span><small>E-mail</small><strong>precocerto-fj@proton.me</strong></span></a>
            <p className="pc-contact-note"><ShieldCheck /> Utilize este endereço para contatos relacionados ao PreçoCerto.</p>
          </section>
        : <section ref={dialogRef} className="pc-dev-dialog" role="dialog" aria-modal="true" aria-labelledby="pc-dev-title" aria-describedby="pc-dev-description" tabIndex={-1}>
            <button className="pc-dev-close" type="button" aria-label="Fechar informações" onClick={onClose}><X /></button>
            <header className="pc-dev-header">
              <span className="pc-dev-avatar"><Store aria-hidden="true" /></span>
              <div><small>PREÇOCERTO · MARKETPLACE LOCAL</small><h2 id="pc-dev-title">Comércio local em uma plataforma própria.</h2><p>Catálogo, lojas virtuais, gestão de vendas e comparação de preços em um só ecossistema.</p></div>
            </header>
            <p id="pc-dev-description" className="pc-dev-intro">O PreçoCerto nasceu em Feijó-AC para aproximar consumidores, comerciantes e prestadores locais. Além da comparação de preços, a plataforma evolui como marketplace: cada negócio pode criar sua própria loja virtual, organizar produtos e administrar sua presença e suas vendas dentro do ecossistema.</p>
            <div className="pc-dev-grid">
              <article><ShoppingBag /><div><strong>Marketplace local</strong><p>Uma vitrine digital para negócios da cidade, reunindo descoberta, catálogo, comparação e jornada de compra em um ambiente único.</p></div></article>
              <article><Building2 /><div><strong>Loja virtual própria</strong><p>Comerciantes podem estruturar sua presença digital, publicar produtos e ofertas e gerenciar a operação da própria loja dentro da plataforma.</p></div></article>
              <article><ShieldCheck /><div><strong>Clareza para o consumidor</strong><p>Quando um estabelecimento ainda não possui venda direta habilitada, o PreçoCerto identifica a página como catálogo informativo para evitar confusão.</p></div></article>
              <article><Info /><div><strong>Informação para decidir melhor</strong><p>Preços e estabelecimentos são organizados para facilitar a comparação e ajudar o público a tomar decisões de compra com mais contexto.</p></div></article>
              <article><Code2 /><div><strong>Tecnologia da plataforma</strong><p>Aplicação web construída com React, TypeScript, Vite e integração com Supabase, preparada para experiências responsivas e evolução contínua.</p></div></article>
              <article><Heart /><div><strong>Projeto feito em Feijó</strong><p>Uma iniciativa local pensada para fortalecer a presença digital dos negócios e tornar o comércio da cidade mais acessível para quem compra.</p></div></article>
            </div>
            <div className="pc-dev-signature"><span><UserRound /> Desenvolvimento e idealização</span><strong>Franc D’nis</strong><small>Assinatura técnica do projeto</small></div>
            <footer className="pc-dev-footer"><span><MapPin /> Feijó · Acre · Brasil</span><button type="button" onClick={() => onClose()}><MessageCircle /> Fechar</button></footer>
          </section>}
    </div>,
    document.body,
  );
}
type BasketEntry = { productId: string; quantity: number };
const BASKET_KEY = "precocerto:active_basket_items";

function readBasket(): BasketEntry[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(BASKET_KEY) || "[]") as Array<Partial<BasketEntry> & { id?: string | number }>;
    if (!Array.isArray(parsed)) return [];
    return parsed.map(item => ({ productId: String(item.productId ?? item.id ?? ""), quantity: Math.max(1, Number(item.quantity || 1)) })).filter(item => item.productId);
  } catch { return []; }
}

function writeBasket(items: BasketEntry[]) {
  localStorage.setItem(BASKET_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event("pc:basket-changed"));
}

function useBasket() {
  const [items, setItems] = useState<BasketEntry[]>(readBasket);
  useEffect(() => {
    const refresh = () => setItems(readBasket());
    window.addEventListener("storage", refresh);
    window.addEventListener("pc:basket-changed", refresh);
    return () => { window.removeEventListener("storage", refresh); window.removeEventListener("pc:basket-changed", refresh); };
  }, []);
  const update = (productId: string | number, delta: number) => {
    const id = String(productId);
    const current = readBasket();
    const found = current.find(item => item.productId === id);
    const next = found
      ? current.map(item => item.productId === id ? { ...item, quantity: item.quantity + delta } : item).filter(item => item.quantity > 0)
      : delta > 0 ? [...current, { productId: id, quantity: delta }] : current;
    writeBasket(next);
  };
  return { items, update, count: items.reduce((sum, item) => sum + item.quantity, 0) };
}

export function ThemeButton() {
  const { theme, toggleTheme } = useSiteTheme();
  const dark = theme === "dark";
  // O ícone mostra o modo JÁ ATIVO (lua = escuro ativo, sol = claro ativo),
  // não o destino do clique — e o fundo colorido (âmbar/azul) reforça isso
  // visualmente, para não depender só da forma do ícone.
  return <button className="ref-theme" type="button" data-active-theme={dark ? "dark" : "light"} onClick={toggleTheme} aria-pressed={dark} aria-label={dark ? "Tema escuro ativo — trocar para o tema claro" : "Tema claro ativo — trocar para o tema escuro"}>{dark ? <Moon /> : <Sun />}</button>;
}

type PublicSection = "home" | "sectors" | "search" | "basket" | "stores" | "profile";

/** Cabeçalho das páginas internas: o mesmo do início, com "voltar" quando pedido. */
export function PublicHeader({ backOnly = false }: { current?: PublicSection; backOnly?: boolean; title?: string; logo?: string }) {
  return <ShopHeader back={backOnly} />;
}

/* Rodape unico do site.
 *
 * Antes havia aqui uma grade de quatro colunas com doze links, e toda ela era
 * escondida por CSS (`.ref-footer__grid{display:none!important}`) em todas as
 * paginas. Ou seja: doze links invisiveis viajavam no HTML de cada rota, sem
 * servir a ninguem, e o que sobrava na tela era so a linha legal, ocupando
 * quase 200px de altura.
 *
 * Agora o que existe no HTML e o que aparece na tela: uma barra com a marca,
 * os quatro destinos que as pessoas realmente procuram no rodape, e a linha
 * legal com o aviso de preco. */
export function PublicFooter() {
  return <footer className="ref-footer">
    <div className="ref-shell ref-footer__bar">
      <Link className="ref-footer__mark" to="/" aria-label="Preço Certo, página inicial">
        <img src="/preco-certo-mark.svg?v=17" alt="" width="26" height="26" />
        <span><strong>Preço Certo</strong><small>Feijó, Acre</small></span>
      </Link>
      <nav className="ref-footer__links" aria-label="Links do rodapé">
        <Link to="/sobre">Sobre</Link>
        <Link to="/estabelecimentos">Estabelecimentos</Link>
        <Link to="/lojista">Área do lojista</Link>
        <Link to="/colaborar">Colaborar</Link>
        <Link to="/contato">Fale conosco</Link>
      </nav>
    </div>
    <div className="ref-shell ref-footer__legal">
      <small>&copy; 2026 PreçoCerto · Feijó, Acre · dev &lt;Franc D’nis&gt;</small>
      <span><ShieldCheck aria-hidden="true" /> Navegação segura</span>
      <span><BadgeCheck aria-hidden="true" /> Preços podem mudar. Confirme no estabelecimento antes da compra.</span>
      <span>Desenvolvido por <strong>Franc Denis</strong></span>
    </div>
  </footer>;
}

export function AppDock({ current }: { current?: "home" | "search" | "basket" | "stores" | "favorites" }) {
  const { pathname } = useLocation();
  const { count } = useBasket();
  const active = current ?? (pathname === "/" ? "home"
    : pathname.startsWith("/buscar") || pathname.startsWith("/produto/") ? "search"
    : pathname.startsWith("/cesta") ? "basket"
    : pathname.startsWith("/favoritos") ? "favorites"
    : pathname.startsWith("/estabelecimento") || pathname.startsWith("/loja/") || pathname.startsWith("/explorar") || pathname.startsWith("/cidade") ? "stores"
    : undefined);
  // Aquece o chunk lazy da rota assim que o dedo/mouse chega perto do link
  // (hover, foco, ou o toque inicial no mobile) — o clique real então só
  // espera a montagem, não o download+compilação do módulo. Não muda pra
  // onde o link leva nem quando a navegação acontece.
  const warm = (path: string) => () => prefetchRoute(path);
  return <nav className="ref-dock" aria-label="Navegação principal do aplicativo">
    <Link className={active === "home" ? "is-active" : ""} to="/" aria-current={active === "home" ? "page" : undefined}><LayoutDashboard aria-hidden="true" /><span>Início</span></Link>
    <Link className={active === "search" ? "is-active" : ""} to="/buscar" aria-current={active === "search" ? "page" : undefined} onMouseEnter={warm("/buscar")} onFocus={warm("/buscar")} onTouchStart={warm("/buscar")}><Search aria-hidden="true" /><span>Buscar</span></Link>
    <Link className={active === "basket" ? "is-active" : ""} to="/cesta-basica" aria-current={active === "basket" ? "page" : undefined} onMouseEnter={warm("/cesta")} onFocus={warm("/cesta")} onTouchStart={warm("/cesta")}><ShoppingBasket aria-hidden="true" />{count > 0 && <b className="ref-dock__badge" aria-label={`${count} itens na cesta`}>{count > 99 ? "99+" : count}</b>}<span>Cesta</span></Link>
    <Link className={active === "stores" ? "is-active" : ""} to="/estabelecimentos" aria-current={active === "stores" ? "page" : undefined} onMouseEnter={warm("/estabelecimentos")} onFocus={warm("/estabelecimentos")} onTouchStart={warm("/estabelecimentos")}><Store aria-hidden="true" /><span>Lojas</span></Link>
    <Link className={active === "favorites" ? "is-active" : ""} to="/favoritos" aria-current={active === "favorites" ? "page" : undefined} onMouseEnter={warm("/favoritos")} onFocus={warm("/favoritos")} onTouchStart={warm("/favoritos")}><Heart aria-hidden="true" /><span>Favoritos</span></Link>
  </nav>;
}
/**
 * Substitui o header fixo em páginas sem navegação (colaborar, contato,
 * detalhe de estabelecimento): sem barra sólida ocupando espaço — só a
 * logomarca e um botão de voltar flutuando sobre o topo da página.
 */
export function MinimalTopBar({ variant = "dark" }: { variant?: "dark" | "light" }) {
  const navigate = useNavigate();
  return <div className={`pc-mini-top pc-mini-top--${variant}`}>
    <Link className="pc-mini-top__brand" to="/" aria-label="Preço Certo, página inicial">
      <img src="/preco-certo-mark.svg?v=17" alt="" width="34" height="34" />
      <span><strong>Preço Certo</strong><small>Feijó, Acre</small></span>
    </Link>
    <button type="button" className="pc-mini-top__back" onClick={() => window.history.length > 1 ? navigate(-1) : navigate("/")} aria-label="Voltar para a página anterior">
      <ArrowLeft aria-hidden="true" />
    </button>
  </div>;
}
