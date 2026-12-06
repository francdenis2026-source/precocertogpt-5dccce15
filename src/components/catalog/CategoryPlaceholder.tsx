import type { LucideIcon } from "lucide-react";
import {
  Apple, Baby, Beef, Candy, Coffee, Cookie, CupSoda, Droplets, Fish, Package, PawPrint, Pill, Sandwich,
  ShowerHead, Snowflake, Sparkles, SprayCan, Croissant, Wheat, Milk, Soup, PenLine, Scissors, Smile, Wine,
} from "lucide-react";
import { formatCategoryLabel } from "../../lib/categoryLabels";
import "./CategoryPlaceholder.css";

const norm = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Ícone e cor por categoria, para produtos ainda sem foto. */
const RULES: Array<[RegExp, LucideIcon, string]> = [
  [/cerveja|vinho|whisky|vodka|cachaca/, Wine, "#8a5a1f"],
  [/limpeza|sabao|detergente|desinfet|amaciante/, SprayCan, "#2f7fb5"],
  [/bucal|dent|creme dental|escova/, Smile, "#2f8fa8"],
  [/cabelo|shampoo|condicionador/, Scissors, "#9a4fb0"],
  [/higiene|sabonete|desodorante|absorvente/, ShowerHead, "#3c8fbd"],
  [/perfum|cuidados_pele|pele|cosmet/, Sparkles, "#b0548a"],
  [/acougue|carne|frango|calabresa|linguica|salsicha/, Beef, "#b5452f"],
  [/peixe|pescado/, Fish, "#2f7fa8"],
  [/hortifruti|fruta|verdura|legume/, Apple, "#3f9a45"],
  [/laticinio|leite|queijo|iogurte/, Milk, "#4d7fb8"],
  [/bebidas_em_po|cafe|achocolat/, Coffee, "#7a4b2a"],
  [/refrigerante|bebida|suco/, CupSoda, "#d0592b"],
  [/biscoito|bolacha|bolo/, Cookie, "#b5792f"],
  [/doce|chocolate|bala|snack/, Candy, "#c2477a"],
  [/padaria|pao|paes|croissant/, Croissant, "#b5792f"],
  [/sanduiche|hamburguer|lanche|tapioca|panqueca|porc|salgado|adiciona|chapa|batata/, Sandwich, "#c0662f"],
  [/pronto|sopa/, Soup, "#c0662f"],
  [/congelado|sorvete/, Snowflake, "#3a8fc0"],
  [/infantil|bebe|fralda/, Baby, "#d07aa0"],
  [/medicamento|farmacia|suplemento/, Pill, "#2f9a7a"],
  [/papelaria/, PenLine, "#5a6bb5"],
  [/pet|racao/, PawPrint, "#8a6a3f"],
  [/condimento|tempero|molho|oleo/, Droplets, "#b58a1f"],
  [/mercearia|arroz|feijao|farinha|cereal|massa/, Wheat, "#a8862f"],
];

export function categoryVisual(category?: string | null, name?: string | null) {
  const hay = norm(`${category || ""} ${name || ""}`);
  const cat = norm(category || "");
  const rule = RULES.find(([re]) => re.test(cat)) ?? RULES.find(([re]) => re.test(hay));
  return { Icon: rule?.[1] ?? Package, color: rule?.[2] ?? "#6d5a9a" };
}

export function CategoryPlaceholder({ category, name, className = "", showLabel = true }: { category?: string | null; name?: string | null; className?: string; showLabel?: boolean }) {
  const { Icon, color } = categoryVisual(category, name);
  const label = category ? formatCategoryLabel(category) : "Produto";
  return <span className={`pc-cat-ph ${className}`.trim()} style={{ "--ph": color } as React.CSSProperties} role="img" aria-label={`${name || "Produto"} — ainda sem foto`}>
    <span className="pc-cat-ph__icon"><Icon aria-hidden="true" /></span>
    {showLabel && <small>{label}</small>}
  </span>;
}
