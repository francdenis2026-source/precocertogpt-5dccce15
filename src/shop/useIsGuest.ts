import { useAuth } from "../auth/AuthProvider";
import { usePriceVisibility } from "../hooks/usePriceVisibility";

/** Visitante = sem conta e sem a chave "todos os preços visíveis" do admin.
 *  Enquanto a sessão ou a chave carregam ninguém é bloqueado, para o preço
 *  não piscar travado para quem pode ver. */
export function useIsGuest() {
  const { user, loading } = useAuth();
  const { allPricesVisible, loading: pricesLoading } = usePriceVisibility();
  return !loading && !pricesLoading && !user && !allPricesVisible;
}
