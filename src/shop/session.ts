import { useEffect, useState } from "react";
import { readBasket } from "../lib/basket";
import { loadSessionProfile, supabase } from "../lib/roles";

/** Só diz se há sessão; o cartão da conta é do UserAccountHub. */
export function useSignedIn() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const profile = await loadSessionProfile();
      if (active) setSignedIn(Boolean(profile));
    };
    void refresh();
    window.addEventListener("pc:auth-changed", refresh);
    const subscription = supabase?.auth.onAuthStateChange(() => { window.setTimeout(() => void refresh(), 0); });
    return () => {
      active = false;
      window.removeEventListener("pc:auth-changed", refresh);
      subscription?.data.subscription.unsubscribe();
    };
  }, []);
  return signedIn;
}

const countItems = () => readBasket().reduce((sum, item) => sum + item.quantity, 0);

export function useBasketCount() {
  const [count, setCount] = useState(countItems);
  useEffect(() => {
    const refresh = () => setCount(countItems());
    window.addEventListener("storage", refresh);
    window.addEventListener("pc:basket-changed", refresh);
    return () => { window.removeEventListener("storage", refresh); window.removeEventListener("pc:basket-changed", refresh); };
  }, []);
  return count;
}
