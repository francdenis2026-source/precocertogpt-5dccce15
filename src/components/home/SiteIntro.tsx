import { useEffect, useRef, useState } from "react";
import "./SiteIntro.css";

const SESSION_KEY = "pc-intro-shown";
const DURATION = 3000;
const DURATION_REDUCED = 1100;

/** Abertura do Preço Certo: uma nota de mercado é "impressa" com o mesmo
 *  produto em três lojas, a etiqueta amarela marca o menor preço e a marca
 *  aparece. Mostra em três segundos o que o site faz.
 *  Aparece uma vez por sessão, só na home, e sai com qualquer toque, tecla ou
 *  rolagem. Não prende o foco nem esconde a página: é uma camada decorativa
 *  por cima de um conteúdo que já está pronto atrás dela. */
export function SiteIntro() {
  const [state, setState] = useState<"hidden" | "running" | "leaving">("hidden");
  const reduced = useRef(false);

  useEffect(() => {
    try { if (sessionStorage.getItem(SESSION_KEY)) return; } catch { /* sem storage: mostra uma vez */ }
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    try { sessionStorage.setItem(SESSION_KEY, "1"); } catch { /* ignora */ }
    setState("running");
  }, []);

  useEffect(() => {
    if (state !== "running") return;
    const total = reduced.current ? DURATION_REDUCED : DURATION;
    const leave = () => setState(current => (current === "running" ? "leaving" : current));
    const timer = window.setTimeout(leave, total);
    const done = window.setTimeout(() => setState("hidden"), total + 420);
    window.addEventListener("pointerdown", leave);
    window.addEventListener("keydown", leave);
    window.addEventListener("wheel", leave, { passive: true });
    window.addEventListener("touchmove", leave, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(done);
      window.removeEventListener("pointerdown", leave);
      window.removeEventListener("keydown", leave);
      window.removeEventListener("wheel", leave);
      window.removeEventListener("touchmove", leave);
    };
  }, [state]);

  // Depois de sair, some de vez: nada fica por cima da página.
  useEffect(() => {
    if (state !== "leaving") return;
    const timer = window.setTimeout(() => setState("hidden"), 420);
    return () => window.clearTimeout(timer);
  }, [state]);

  if (state === "hidden") return null;

  return (
    <div className={`pci ${state === "leaving" ? "is-leaving" : ""}`} aria-hidden="true">
      <div className="pci__stage">
        <div className="pci__receipt">
          <p className="pci__rhead">Bolacha Miragina Água e Sal 330g</p>
          <ul className="pci__rows">
            <li><span>100% Feijoense</span><b>R$ 5,99</b></li>
            <li><span>Comercial Central</span><b>R$ 5,50</b></li>
            <li className="is-best"><span>Comercial Vanderley</span><b>R$ 5,00</b></li>
          </ul>
          <span className="pci__tag">menor preço</span>
          <p className="pci__save">Economia de R$ 0,99 na mesma bolacha</p>
        </div>

        <div className="pci__brandline">
          <img className="pci__mark" src="/preco-certo-mark.svg?v=17" alt="" width="44" height="44" />
          <p className="pci__brand">Preço Certo</p>
        </div>
        <p className="pci__line">Compare os mercados de Feijó antes de sair de casa.</p>
      </div>
      <span className="pci__bar" />
    </div>
  );
}
