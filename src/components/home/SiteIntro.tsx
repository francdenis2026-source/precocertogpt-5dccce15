import { useEffect, useRef, useState } from "react";
import "./SiteIntro.css";

const SESSION_KEY = "pc-intro-shown";
const DURATION = 2300;
const DURATION_REDUCED = 1100;

/** Abertura curta do PreçoCerto: mostra a marca e, em dois segundos, o que o
 *  site faz — o mesmo produto com preços diferentes e o menor em destaque.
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
        <img className="pci__mark" src="/pwa-192x192.png" alt="" width="72" height="72" />
        <p className="pci__brand">Preço<span>Certo</span></p>
        <p className="pci__place">Feijó · Acre</p>

        <div className="pci__demo">
          <span className="pci__item">Arroz 1 kg</span>
          <span className="pci__price pci__price--high">R$ 7,00</span>
          <span className="pci__price pci__price--low">R$ 5,99<small>menor preço</small></span>
        </div>

        <p className="pci__line">Veja onde está mais barato antes de sair de casa.</p>
      </div>
      <span className="pci__bar" />
    </div>
  );
}
