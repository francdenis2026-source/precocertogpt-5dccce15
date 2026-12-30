import { Link } from "react-router-dom";
import { ArrowRight, ListChecks } from "lucide-react";

export function ShoppingListPromo({ guest }: { guest: boolean }) {
  return (
    <section className="pcs-note" aria-labelledby="pcs-list-title">
      <div>
        <ListChecks aria-hidden="true" />
        <div>
          <h2 id="pcs-list-title">Monte sua lista de compras e veja onde ela custa menos</h2>
          <p>
            Digite os produtos, filtre por estabelecimento ou categoria e veja o total da cesta em cada loja.
            {guest ? " A ferramenta é gratuita para quem tem cadastro na plataforma." : ""}
          </p>
        </div>
      </div>
      <Link className="pcs-btn pcs-btn--quiet" to={guest ? "/cadastro" : "/minhas-listas"}>{guest ? "Criar conta grátis" : "Abrir minhas listas"} <ArrowRight aria-hidden="true" /></Link>
    </section>
  );
}
