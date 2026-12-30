# Design System: PreçoCerto

This document describes the design system as it actually exists in the codebase after the
2026 professional redesign. It replaces an earlier version of this file that described a
token file and color palette that were never implemented.

## Direction

PreçoCerto is a hyperlocal price-comparison marketplace for Feijó, Acre. The visual language
is editorial and evidence-led: real catalog data, real store names, and real price ranges do
the persuasive work. The redesign's job was to replace roughly two dozen layered "polish"
CSS files — several of them contradicting each other — with one coherent system, and to
rebuild every page's markup on top of it.

## Tokens

The canonical token file is `src/reference/DesignSystem2.css`, imported once in `src/main.tsx`.
All tokens live under a `--pc-*` namespace and flip automatically for dark mode via
`html[data-theme="dark"]`. Legacy `--ref-*` variable names used throughout older page CSS are
bridged onto the same tokens by a single rule scoped to `.ref-page, .ref-auth, .ref-admin`, so
older files did not all need to be rewritten by hand to benefit from the real tokens.

| Role | Light | Dark |
| --- | --- | --- |
| Canvas | `#fbf5ed` | `#1f1511` |
| Surface | `#fffaf4` | `#2a1c17` |
| Surface 2 | `#f6e7dc` | `#34231d` |
| Ink | `#3a2118` | `#fff4e8` |
| Muted | `#765a4c` | `#d8bfaf` |
| Border | `#e7d4c7` | `#5a3a2e` |
| Primary / verified price | `#b64f32` | `#ee9a78` |
| Primary strong | `#8f3822` | `#ffb497` |
| Accent | `#c65d3b` | `#e77f5d` |
| Alert | `#9b3f27` | `#f1a184` |

O modo escuro usa uma escala quente de cacau e mogno, com marfim para texto e terracota para
ação, preço, foco e estados importantes. As cores verde e laranja originais aparecem somente
dentro da logomarca, sempre sobre uma placa marfim no chrome escuro para preservar sua fidelidade. A camada
`GlobalMineralDark2026.css`, carregada após os estilos históricos, remapeia as
superfícies legadas para os mesmos papéis semânticos em todas as páginas.

`HomepageVisualRefinement2026.css`, carregado por último, conecta as variáveis
históricas `--nx-*` e `--mh-*` aos tokens canônicos. Ele também unifica player,
avatar, CTAs, categorias e dock sem criar outra paleta local.

Typography uses Manrope Variable as the canonical display/body family. Inter and Outfit remain
loaded for older page-specific rules while those surfaces migrate to the shared tokens.

### Vitrine de compras (`pcs-`, `src/shop/`)

O padrão atual do site público (dez/2026). Substitui a antiga home `pc26`. Referência: aplicativo
de compras. Fundo cinza-claro neutro, superfícies brancas, azul da marca (`#0957d6`; botões sempre `--pc-fill` com texto branco; no escuro `#1f6feb`, textos `#88b4fa`, sobre grafite `#121316`) para ação e preço
confirmado, amarelo só na logomarca e em alertas de preço.

- `ShopHeader.tsx`: o único cabeçalho público (`PublicHeader` o renderiza). Busca sempre visível,
  navegação secundária no computador e menu no celular. `.pcs-header__account` recebe a conta.
- `SearchBar.tsx`: sugestões, lojas, buscas recentes e correção de digitação. Em `/buscar`, a URL
  é o único estado (`q`, `categoria`, `ordem`, `pagina`...).
- `src/lib/shopSearch.ts`: o único motor de busca de produtos. Produto procurado primeiro, depois
  os que só citam o termo; cada grupo do menor para o maior preço.
- `ProductCard.tsx` e `ProductPhoto.tsx`: o único cartão de produto. Foto quadrada, fundo branco
  também no tema escuro, produto inteiro (`contain`). Sem foto: ícone da categoria e "Sem foto".
- Estilos em `shop.css` (compartilhado), `home.css` e `results.css`.

Página de loja (`src/reference/StoreDetailProfessional.tsx` + `src/shop/store.css`): capa curta com foto,
categorias na lateral (círculos no celular), prateleiras por categoria e lista completa com filtro.

## Primitives (Fase 1)

`DesignSystem2.css` also defines reusable primitive classes so new pages mostly need JSX, not
bespoke CSS: `.pc-shell` (page width), `.pc-section`, `.pc-btn` (primary/secondary/ghost/
danger/gold, with size variants), `.pc-field`/`.pc-input`/`.pc-select`/`.pc-textarea`,
`.pc-badge`/`.pc-chip`, `.pc-card`, `.pc-hero` (editorial image+scrim+content pattern),
`.pc-product-card`, `.pc-store-card`, `.pc-kpi-grid`/`.pc-kpi`, and a `.pc-chart` family
(line/area/bar) built to the house dataviz rules (single-hue magnitude/time encodings, no
decorative metrics, always paired with real numbers).

## Global chrome

`src/reference/ReferenceExperience.tsx` exports the header, footer and mobile dock used by
every public and account-facing page: `PublicHeader` (renders `ShopHeader`, see above), `PublicFooter`, and `AppDock` (a five-destination bottom bar — Início, Buscar,
Cesta, Lojas, Favoritos — shown only under 680px). Their styling lives in `Chrome2026.css`.
Product-detail and store-detail pages keep a persistent mobile action bar instead of the dock,
since a single conversion-focused CTA outperforms navigation chrome on a detail page.

## Page inventory and treatment

Public shopping pages (home, search, product detail, establishments, cesta, cesta inteligente,
favoritos, setores, institucional) share `PublicHeader`/`PublicFooter` and the primitives above,
and are fully theme-aware (light/dark). Home's hero, search results, product detail, the
establishment directory and the smart-basket planner were rebuilt on `Home2026.css`,
`SearchDiscovery2026.css`, `ProductDetailUltimate2026.css` and `Stores2026.css` respectively —
each page's CSS was consolidated from what was previously 3–5 competing files into one.

Authentication (`ReferenceAuthPage`), the merchant onboarding flow (`MerchantOnboarding`), and
the video-generation studio (`AdminVideoStudio`) use an intentional fixed-dark editorial
treatment rather than toggling with the site theme — the same pattern as the auth page's
photographic story panel. This is a deliberate choice for focused, conversion-oriented flows,
not a bug.

Admin (`AdminControlCenter`, `AdminCatalogWorkspace`) and the merchant dashboard
(`ReferenceMerchantDashboard`) use an espresso-brown sidebar with a gold active state, tokenized
cards and tabular KPIs, driven by the `--am-*` variables in `AdminMerchantRedesign2026.css`. The
palette was rebuilt to drop an earlier emerald-green accent entirely and instead reuse the same
warm cacau/terracotta family as the public dark theme (`--am-navy-2` maps to the site's
`Primary`/`Primary strong` colors) — one brand language instead of two. Admin responds to
`html[data-theme="dark"]`: the same variables are redefined to the site's own dark cacau surface
values (`--am-canvas`/`--am-surface`/`--am-ink`/etc. match the dark row of the token table above),
so every rule that already referenced `var(--am-*)` re-themes automatically, and a handful of
hardcoded-white elements (KPI tiles, table header, status chips, price-gate toggle) got explicit
dark overrides alongside it. The admin shell was also compacted (tighter sidebar nav padding,
smaller panel/card padding) so the `/admin` overview fits one 1366×768 viewport without scrolling,
and the top bar now carries the same `ThemeButton` and `HeaderRadioPlayer` used on the public
site instead of admin having no way to switch theme or hear the radio. The
`/admin/usuarios` page also gained a compact KPI hero strip (`.acc-users-hero`: total accounts,
admins, moderators, active in the last 7 days — all computed from real rows, no placeholder
numbers) above its table.

## Business logic (unchanged)

The redesign only touched markup and CSS. All real logic was preserved exactly: Supabase-backed
auth and roles (`lib/roles.ts`), the product/store catalog with local fallback
(`data/remoteCatalog.ts`), localStorage-backed basket and smart-basket planner, favorites,
merchant application review, admin price/order/user management, and the Remotion video-export
pipeline. The merchant dashboard's KPI numbers are intentionally mocked, as they were before —
reconnecting them to real metrics is a functionality change outside this redesign's scope.

## Accessibility

- A skip link targets `#conteudo-principal`.
- Icon-only controls carry `aria-label`s; decorative icons are hidden from assistive tech where
  appropriate.
- Theme choice persists in `localStorage`, applied via `data-theme` and mirrored to
  `color-scheme`.
- `prefers-reduced-motion: reduce` is respected by the shared motion layer
  (`InteractionPolish.css`) and by page-specific animations.
- Status is never conveyed by color alone.

## Known follow-ups

- Admin dark mode covers `AdminControlCenter`'s shared shell (sidebar, top bar, cards, tables,
  chips) and was verified on `/admin/usuarios`; `AdminCatalogWorkspace` (`.acw-*`) and the
  merchant dashboard (`.ref-admin*`) share the same `--am-*` variables so they inherit the same
  dark palette, but were not individually screenshot-checked.
- A handful of small, low-traffic surfaces (e.g. the account dropdown menu, error-message
  backgrounds on the auth form) intentionally keep a couple of hardcoded colors because they
  sit on an always-dark or always-neutral surface; this is documented in code rather than
  silently left inconsistent.
- Several now-unreachable CSS rules (from replaced bespoke headers/footers) were removed during
  the rewrite; a handful of very large, rarely-touched files (e.g. full admin CSS) were not
  audited rule-by-rule for leftover dead selectors, since they don't affect what renders.
