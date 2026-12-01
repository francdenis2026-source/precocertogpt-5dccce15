import { ArrowUpRight } from "lucide-react";
import projetoNorte from "../../assets/home-2026/projeto-norte-2026.webp";
import projetoNextvita from "../../assets/home-2026/projeto-nextvita-2026.webp";
import "./OtherProjects.css";

type Project = {
  id: string;
  name: string;
  tagline: string;
  text: string;
  href: string;
  host: string;
  image: string;
  accent: string;
};

const PROJECTS: Project[] = [
  {
    id: "norte",
    name: "Norte Concursos",
    tagline: "Sua preparação tem um norte",
    text: "Plataforma de estudo para concursos das carreiras policiais, com questões por banca, simulados cronometrados e dez questões grátis por dia, sem cadastro.",
    href: "https://norteconcursos.xyz/",
    host: "norteconcursos.xyz",
    image: projetoNorte,
    accent: "#e0a526",
  },
  {
    id: "nextvita",
    name: "NextVita",
    tagline: "Compre de quem é daqui. Cuide de você todo dia.",
    text: "Aplicativo de bem-estar e loja das marcas de Feijó: acompanhe água, treino, sono e alimentação, e compre de lojas da região.",
    href: "https://www.nextvita.life/",
    host: "nextvita.life",
    image: projetoNextvita,
    accent: "#1fb98a",
  },
];

/** Vitrine dos outros projetos feitos em Feijó. Fica no fim da home, depois de
 *  a pessoa já ter o que veio buscar — divulga sem atrapalhar a comparação. */
export function OtherProjects() {
  return (
    <section className="ph-section ph-wrap pop" aria-labelledby="pop-title">
      <header className="ph-section__head">
        <div>
          <h2 id="pop-title">Outros projetos feitos em Feijó</h2>
          <p>Do mesmo desenvolvedor do PreçoCerto. Abrem em uma nova aba.</p>
        </div>
      </header>
      <ul className="pop__list">
        {PROJECTS.map(project => (
          <li key={project.id}>
            <a
              className="pop__card"
              href={project.href}
              target="_blank"
              rel="noopener noreferrer"
              style={{ ["--pop-accent" as string]: project.accent }}
            >
              <span className="pop__shot">
                <img src={project.image} alt={`Tela inicial do site ${project.name}`} loading="lazy" decoding="async" width="1100" height="636" />
              </span>
              <span className="pop__body">
                <strong className="pop__name">{project.name}</strong>
                <span className="pop__tagline">{project.tagline}</span>
                <span className="pop__text">{project.text}</span>
                <span className="pop__link">{project.host} <ArrowUpRight aria-hidden="true" /></span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
