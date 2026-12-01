import { useEffect, useState } from "react";
import { Check, Download, MoreVertical, Share, SquarePlus, X } from "lucide-react";
import { type InstallPromptEvent, clearCapturedInstallPrompt, getCapturedInstallPrompt } from "../../lib/pwaInstall";
import "./InstallAppBanner.css";

type Platform = "ios" | "android" | "desktop-chromium" | "desktop-safari" | "other";

const DISMISS_KEY = "pc-install-section-dismissed";

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
}

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  const iPadOS = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  if (/iphone|ipad|ipod/i.test(ua) || iPadOS) return "ios";
  if (/android/i.test(ua)) return "android";
  if (/Edg\/|Chrome\//.test(ua) && !/OPR\//.test(ua)) return "desktop-chromium";
  if (/Safari\//.test(ua) && /Macintosh/.test(ua)) return "desktop-safari";
  return "other";
}

const DEVICE_LABEL: Record<Platform, string> = {
  ios: "iPhone ou iPad",
  android: "Android",
  "desktop-chromium": "computador (Chrome ou Edge)",
  "desktop-safari": "Mac (Safari)",
  other: "seu navegador",
};

/** Passo a passo manual quando o navegador não oferece o botão de instalar. */
function ManualSteps({ platform }: { platform: Platform }) {
  if (platform === "ios") {
    return <ol className="pia__steps">
      <li><Share aria-hidden="true" /> Toque em <b>Compartilhar</b> na barra do Safari</li>
      <li><SquarePlus aria-hidden="true" /> Escolha <b>Adicionar à Tela de Início</b></li>
    </ol>;
  }
  if (platform === "android") {
    return <ol className="pia__steps">
      <li><MoreVertical aria-hidden="true" /> Abra o menu <b>⋮</b> do navegador</li>
      <li><SquarePlus aria-hidden="true" /> Toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b></li>
    </ol>;
  }
  if (platform === "desktop-safari") {
    return <ol className="pia__steps">
      <li><Share aria-hidden="true" /> No menu <b>Arquivo</b>, escolha <b>Adicionar ao Dock</b></li>
    </ol>;
  }
  return <ol className="pia__steps">
    <li><Download aria-hidden="true" /> Clique no ícone de <b>instalar</b> na barra de endereço do navegador</li>
  </ol>;
}

/** Faixa da home: explica que o app é grátis e oferece a instalação certa para o aparelho detectado. */
export function InstallAppBanner() {
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [hidden, setHidden] = useState(true);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;
    try { if (localStorage.getItem(DISMISS_KEY)) return; } catch { /* sem storage: segue */ }
    setPlatform(detectPlatform());
    setHidden(false);
    const captured = getCapturedInstallPrompt();
    if (captured) setPromptEvent(captured);
    const onPrompt = (event: Event) => { event.preventDefault(); setPromptEvent(event as InstallPromptEvent); };
    const onInstalled = () => { setInstalled(true); setPromptEvent(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (hidden || !platform) return null;

  const install = async () => {
    if (!promptEvent) return;
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    clearCapturedInstallPrompt();
    setPromptEvent(null);
    if (choice.outcome === "accepted") setInstalled(true);
  };

  const dismiss = () => {
    setHidden(true);
    try { localStorage.setItem(DISMISS_KEY, "1"); } catch { /* ignora */ }
  };

  return (
    <section className="ph-wrap pia" aria-labelledby="pia-title">
      <button type="button" className="pia__close" onClick={dismiss} aria-label="Fechar aviso do aplicativo"><X aria-hidden="true" /></button>
      <div className="pia__brand" aria-hidden="true">
        <img src="/pwa-192x192.png" alt="" width="64" height="64" />
      </div>
      <div className="pia__copy">
        <p className="pia__eyebrow">App grátis · sem loja de aplicativos</p>
        <h2 id="pia-title">Tenha o PreçoCerto na tela inicial</h2>
        <p>
          O app é gratuito para qualquer pessoa que abre o site. Detectamos que você está no <b>{DEVICE_LABEL[platform]}</b>
          {installed ? "." : " e mostramos o jeito certo de instalar: ocupa pouco espaço e abre direto, como um aplicativo."}
        </p>
        {installed
          ? <p className="pia__done" role="status"><Check aria-hidden="true" /> Instalado. Procure o ícone PreçoCerto na sua tela inicial.</p>
          : promptEvent
            ? <button type="button" className="pia__cta" onClick={() => void install()}><Download aria-hidden="true" /> Instalar app grátis</button>
            : <ManualSteps platform={platform} />}
      </div>
      {platform.startsWith("desktop") && <figure className="pia__qr">
        <img src="/qr-precocerto.svg" alt="QR code para abrir o PreçoCerto no celular" width="104" height="104" loading="lazy" />
        <figcaption>Quer no celular? Aponte a câmera.</figcaption>
      </figure>}
    </section>
  );
}
