import { StoreNameLink } from "../catalog/StoreNameLink";
import { catalogDateInfo } from "../catalog/UpdatedTag";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import type { Product } from "../../data/catalog";
import { resolveProductImage } from "../../data/productImageResolver";
import { readableName } from "../../lib/displayName";
import "./ProductQuickModal.css";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const TIME_ZONE = "America/Rio_Branco";

function formatDate(value?: string) {
  if (!value || !Number.isFinite(Date.parse(value))) return "—";
  return new Date(value).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: TIME_ZONE });
}

// Situação de cada loja em relação ao último registro de preço, sem limite de dias.
export function PriceStatus({ value, previous }: { value: number; previous?: number }) {
  if (previous === undefined) {
    return <small className="pqm-status">Primeiro registro</small>;
  }
  if (previous === value) {
    return <small className="pqm-status">Sem alteração no último registro</small>;
  }
  const diff = Math.abs(value - previous);
  const pct = Math.round((diff / previous) * 100);
  const up = value > previous;
  return (
    <small className={`pqm-status ${up ? "is-up" : "is-down"}`}>
      {up ? "Subiu" : "Baixou"} {brl.format(diff)} ({pct}%) · antes {brl.format(previous)}
    </small>
  );
}

type ProductQuickModalProps = { product: Product; onClose: () => void };

export function ProductQuickModal({ product, onClose }: ProductQuickModalProps) {
  const image = resolveProductImage(product);
  const offers = [...(product.offers ?? [])].sort((a, b) => a.value - b.value);
  const detailHref = `/produto/${product.slug || product.id}`;

  // Trava a rolagem da página enquanto o modal está aberto.
  useEffect(() => {
    // position:fixed impede a página de rolar por trás (iOS ignora só overflow:hidden).
    const y = window.scrollY;
    const b = document.body;
    const prev = { position: b.style.position, top: b.style.top, left: b.style.left, right: b.style.right, width: b.style.width, overflow: b.style.overflow };
    b.style.position = "fixed"; b.style.top = `-${y}px`; b.style.left = "0"; b.style.right = "0"; b.style.width = "100%"; b.style.overflow = "hidden";
    return () => {
      Object.assign(b.style, prev);
      window.scrollTo(0, y);
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Renderiza no <body>: a busca usa filter/transform, que prenderia o overlay fixo dentro dela.
  return createPortal(
    <div className="pqm-overlay">
      <button type="button" className="pqm-backdrop" aria-label="Fechar" onClick={onClose} />
      <div className="pqm" role="dialog" aria-modal="true" aria-labelledby="pqm-title">
        <header className="pqm__head">
          <div className="pqm__thumb">
            {image ? <img src={image} alt="" width="64" height="64" loading="lazy" decoding="async" /> : null}
          </div>
          <div className="pqm__title">
            <h2 id="pqm-title">{readableName(product.name)}</h2>
            <p>{[product.brand, product.size && product.size !== "-" ? product.size : product.category].filter(Boolean).join(" · ")}</p>
          </div>
          <button type="button" className="pqm__close" onClick={onClose} aria-label="Fechar">
            <X aria-hidden="true" />
          </button>
        </header>

        <dl className="pqm__summary">
          <div><dt>Menor preço</dt><dd>{brl.format(product.minPrice)}</dd></div>
          <div><dt>Lojas</dt><dd>{offers.length || product.storeCount || 0}</dd></div>
          <div><dt>Cadastro / atualização</dt><dd>{catalogDateInfo(product.createdAt, offers[0]?.capturedAt || product.capturedAt)?.full || formatDate(product.capturedAt)}</dd></div>
        </dl>

        <ul className="pqm__offers">
          {offers.map(offer => (
            <li key={String(offer.establishmentId)}>
              <div className="pqm__store">
                <strong><StoreNameLink name={readableName(offer.establishment)} slug={offer.establishmentSlug} id={offer.establishmentId} /></strong>
                <small>{formatDate(offer.capturedAt)}</small>
              </div>
              <div className="pqm__price">
                <b>{brl.format(offer.value)}</b>
                <PriceStatus value={offer.value} previous={offer.previousPrice} />
              </div>
            </li>
          ))}
          {!offers.length && <li className="pqm__empty">Nenhum preço publicado para este item ainda.</li>}
        </ul>

        <footer className="pqm__foot">
          <Link to={detailHref} onClick={onClose}>Ver página completa →</Link>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
