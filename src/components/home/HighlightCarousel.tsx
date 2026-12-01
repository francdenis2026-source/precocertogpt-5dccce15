import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight, MessageCircle, Pause, Play } from "lucide-react";
import bannerNatal from "../../assets/home-2026/banner-natal-2026.webp";
import bannerAcougue from "../../assets/home-2026/banner-acougue-2026.webp";
import bannerFarmacia from "../../assets/home-2026/banner-farmacia-2026.webp";
import bannerComercio from "../../assets/home-2026/comerciante-feijo-app.webp";
import bannerApp from "../../assets/home-2026/app-showcase-mao-celular-2026-v2.jpg";
import "./HighlightCarousel.css";

type Slide = {
  id: string;
  image: string;
  eyebrow: string;
  title: string;
  text: string;
  cta: string;
  href: string;
  external?: boolean;
  tone: "natal" | "acougue" | "farmacia" | "comercio" | "autor";
};

const SLIDES: Slide[] = [
  {
    id: "natal",
    image: bannerNatal,
    eyebrow: "Dezembro em Feijó",
    title: "A ceia cabe no orçamento",
    text: "Compare item por item antes de sair de casa e veja em qual loja a sua lista de Natal custa menos.",
    cta: "Comparar preços",
    href: "/buscar",
    tone: "natal",
  },
  {
    id: "acougue",
    image: bannerAcougue,
    eyebrow: "Açougues de Feijó",
    title: "Carne com o preço do dia",
    text: "Os cortes dos açougues da cidade, com a data em que cada preço foi registrado. Sem surpresa no balcão.",
    cta: "Ver o açougue",
    href: "/buscar?categoria=acougue",
    tone: "acougue",
  },
  {
    id: "farmacia",
    image: bannerFarmacia,
    eyebrow: "Muito além do mercado",
    title: "Higiene, cuidado pessoal e farmácia",
    text: "Sabonete, creme dental, fralda e itens de farmácia também entram na comparação, junto com a feira e a mercearia.",
    cta: "Ver esses produtos",
    href: "/buscar?categoria=higiene",
    tone: "farmacia",
  },
  {
    id: "comercio",
    image: bannerComercio,
    eyebrow: "Para o comércio da cidade",
    title: "Qualquer comércio pode fazer parte",
    text: "Mercado, açougue, farmácia, padaria ou loja de bairro: publique seus preços e seja encontrado por quem já está decidindo onde comprar.",
    cta: "Cadastrar meu comércio",
    href: "/cadastro-lojista",
    tone: "comercio",
  },
  {
    id: "autor",
    image: bannerApp,
    eyebrow: "Feito em Feijó",
    title: "Desenvolvido por Franc D'nis",
    text: "Um projeto local, construído aqui e aberto a parcerias com comércios, associações e quem quiser somar.",
    cta: "Chamar no WhatsApp",
    href: "https://wa.me/5568992031340?text=Ol%C3%A1%2C%20Franc!%20Vi%20o%20Pre%C3%A7oCerto%20e%20quero%20falar%20sobre%20uma%20parceria.",
    external: true,
    tone: "autor",
  },
];

const INTERVAL = 7000;

/** Vitrine rotativa do topo da home: campanha do mês, seções que as pessoas não
 *  sabem que existem (açougue, farmácia), convite ao comércio e ao contato com
 *  o desenvolvedor. Gira sozinha, mas para quando a pessoa interage. */
export function HighlightCarousel() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const touchX = useRef<number | null>(null);
  const rootRef = useRef<HTMLElement | null>(null);
  const total = SLIDES.length;

  const go = useCallback((next: number) => setIndex((next + total) % total), [total]);
  const step = useCallback((delta: number) => setIndex(current => (current + delta + total) % total), [total]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (paused || reduced) return;
    const timer = window.setInterval(() => setIndex(current => (current + 1) % total), INTERVAL);
    return () => window.clearInterval(timer);
  }, [paused, reduced, total]);

  // Teclado, toque e pausa ficam em listeners nativos: handlers de mouse/teclado
  // direto no <section> acusam elemento não interativo no lint de acessibilidade.
  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") { event.preventDefault(); step(1); }
      if (event.key === "ArrowLeft") { event.preventDefault(); step(-1); }
    };
    const onTouchStart = (event: TouchEvent) => { touchX.current = event.touches[0].clientX; };
    const onTouchEnd = (event: TouchEvent) => {
      if (touchX.current === null) return;
      const delta = event.changedTouches[0].clientX - touchX.current;
      if (Math.abs(delta) > 48) step(delta < 0 ? 1 : -1);
      touchX.current = null;
    };
    const hold = () => setPaused(true);
    const release = () => setPaused(false);
    node.addEventListener("keydown", onKey);
    node.addEventListener("touchstart", onTouchStart, { passive: true });
    node.addEventListener("touchend", onTouchEnd);
    node.addEventListener("mouseenter", hold);
    node.addEventListener("mouseleave", release);
    node.addEventListener("focusin", hold);
    node.addEventListener("focusout", release);
    return () => {
      node.removeEventListener("keydown", onKey);
      node.removeEventListener("touchstart", onTouchStart);
      node.removeEventListener("touchend", onTouchEnd);
      node.removeEventListener("mouseenter", hold);
      node.removeEventListener("mouseleave", release);
      node.removeEventListener("focusin", hold);
      node.removeEventListener("focusout", release);
    };
  }, [step]);

  return (
    <section ref={rootRef} className="phc" aria-roledescription="carrossel" aria-label="Destaques do PreçoCerto">
      <div className="phc__track">
        {SLIDES.map((slide, i) => (
          <article
            key={slide.id}
            className={`phc__slide phc__slide--${slide.tone} ${i === index ? "is-active" : ""}`}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} de ${total}: ${slide.title}`}
            aria-hidden={i !== index}
            inert={i !== index}
          >
            <img className="phc__photo" src={slide.image} alt="" loading={i === 0 ? "eager" : "lazy"} decoding="async" />
            <div className="phc__copy">
              <p className="phc__eyebrow">{slide.eyebrow}</p>
              <h2 className="phc__title">{slide.title}</h2>
              <p className="phc__text">{slide.text}</p>
              {slide.external
                ? <a className="phc__cta" href={slide.href} target="_blank" rel="noopener noreferrer">
                    <MessageCircle aria-hidden="true" /> {slide.cta}
                  </a>
                : <Link className="phc__cta" to={slide.href}>{slide.cta} <ArrowRight aria-hidden="true" /></Link>}
            </div>
          </article>
        ))}
      </div>

      <button type="button" className="phc__arrow phc__arrow--prev" onClick={() => step(-1)} aria-label="Destaque anterior">
        <ChevronLeft aria-hidden="true" />
      </button>
      <button type="button" className="phc__arrow phc__arrow--next" onClick={() => step(1)} aria-label="Próximo destaque">
        <ChevronRight aria-hidden="true" />
      </button>

      <div className="phc__bar">
        <ul className="phc__dots">
          {SLIDES.map((slide, i) => (
            <li key={slide.id}>
              <button
                type="button"
                className={i === index ? "is-current" : ""}
                aria-label={`Ir para o destaque ${i + 1}: ${slide.title}`}
                aria-current={i === index}
                onClick={() => go(i)}
              />
            </li>
          ))}
        </ul>
        {!reduced && (
          <button type="button" className="phc__play" onClick={() => setPaused(p => !p)} aria-label={paused ? "Retomar a troca automática" : "Pausar a troca automática"}>
            {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
          </button>
        )}
      </div>
    </section>
  );
}
