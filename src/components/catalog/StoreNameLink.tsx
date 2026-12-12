import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import "./StoreNameLink.css";

/**
 * Nome do estabelecimento clicável em qualquer área: abre o catálogo da loja.
 * É um span com papel de link (não um <a>) porque na maioria dos cards ele
 * vive dentro de outro link/botão do produto — link dentro de link é HTML
 * inválido e o clique brigaria. Aqui o clique na loja para a propagação e
 * navega para a loja; o clique no resto do card continua indo ao produto.
 */
export function StoreNameLink({
  name,
  slug,
  id,
  className,
  children,
}: {
  name?: string | null;
  slug?: string | null;
  id?: string | number | null;
  className?: string;
  children?: ReactNode;
}) {
  const navigate = useNavigate();
  const label = children ?? name;
  const target = slug || id;
  if (!target || !label) return <>{label}</>;
  const href = `/estabelecimento/${target}`;
  const go = (event: MouseEvent | KeyboardEvent) => {
    event.preventDefault();
    event.stopPropagation();
    navigate(href);
  };
  return (
    <span
      className={`pc-store-link${className ? ` ${className}` : ""}`}
      role="link"
      tabIndex={0}
      aria-label={`Ver catálogo de ${name || "estabelecimento"}`}
      title={`Ver catálogo de ${name || "estabelecimento"}`}
      onClick={go}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") go(event);
      }}
    >
      {label}
    </span>
  );
}
