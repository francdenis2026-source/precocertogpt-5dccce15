import { useEffect, useState } from "react";
import { LayoutGrid, Grid3X3, List } from "lucide-react";

/**
 * Modo de exibição dos produtos nos catálogos (loja, busca e categorias).
 * - grid: cards grandes (como antes)
 * - compact: cards menores, mais produtos por linha (padrão)
 * - list: uma linha por produto, com foto pequena e preço à direita
 * A escolha vale para todos os catálogos e fica salva neste navegador.
 */
export type CatalogView = "grid" | "compact" | "list";

const STORAGE_KEY = "pc-catalog-view";
const EVENT = "pc-catalog-view-change";
const DEFAULT_VIEW: CatalogView = "compact";

function readView(): CatalogView {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "grid" || saved === "compact" || saved === "list") return saved;
  } catch {
    /* armazenamento indisponível: usa o padrão */
  }
  return DEFAULT_VIEW;
}

export function useCatalogView(): [CatalogView, (view: CatalogView) => void] {
  const [view, setView] = useState<CatalogView>(readView);

  useEffect(() => {
    const sync = () => setView(readView());
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const update = (next: CatalogView) => {
    setView(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* segue só nesta página */
    }
    window.dispatchEvent(new Event(EVENT));
  };

  return [view, update];
}

const OPTIONS: { id: CatalogView; label: string; Icon: typeof List }[] = [
  { id: "grid", label: "Cards grandes", Icon: LayoutGrid },
  { id: "compact", label: "Cards menores", Icon: Grid3X3 },
  { id: "list", label: "Lista", Icon: List },
];

export function CatalogViewToggle({ value, onChange, className = "" }: {
  value: CatalogView;
  onChange: (view: CatalogView) => void;
  className?: string;
}) {
  return (
    <div className={`pc-view-toggle ${className}`.trim()} role="group" aria-label="Modo de exibição dos produtos">
      {OPTIONS.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          aria-label={label}
          title={label}
          onClick={() => onChange(id)}
        >
          <Icon aria-hidden="true" />
          <span>{id === "grid" ? "Grande" : id === "compact" ? "Menor" : "Lista"}</span>
        </button>
      ))}
    </div>
  );
}
