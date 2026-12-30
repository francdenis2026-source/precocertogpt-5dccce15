import { useState } from "react";
import type { Product } from "../data/catalog";
import { resolveProductImage } from "../data/productImageResolver";
import { categoryVisual } from "../components/catalog/CategoryPlaceholder";
import "./shop.css";

/**
 * Foto do produto no padrão de aplicativo de compras: sempre quadrada, fundo
 * branco (também no tema escuro) e o produto inteiro, com a mesma folga. Sem
 * foto, entra o ícone da categoria no mesmo quadro, nunca um espaço vazio.
 */
export function ProductPhoto({ product, eager = false }: { product: Product; eager?: boolean }) {
  const source = resolveProductImage(product);
  const [settled, setSettled] = useState<{ source?: string; ok: boolean } | null>(null);
  const state = !source ? "failed" : settled?.source === source ? (settled.ok ? "ready" : "failed") : "loading";
  const { Icon } = categoryVisual(product.category, product.name);
  return (
    <span className={`pcs-photo is-${state}`}>
      {source && state !== "failed" ? (
        <img
          src={source}
          alt=""
          width="240"
          height="240"
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setSettled({ source, ok: true })}
          onError={() => setSettled({ source, ok: false })}
        />
      ) : <span className="pcs-photo__none"><Icon aria-hidden="true" /><small>Sem foto</small></span>}
    </span>
  );
}
