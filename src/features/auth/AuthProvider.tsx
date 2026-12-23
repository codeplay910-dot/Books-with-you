import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "../../services/supabase";
import { loadAccount, type Account } from "../../services/auth";

type Auth = {
  status: "loading" | "anonymous" | "ready" | "error";
  account: Account | null;
  refresh: () => Promise<void>;
};
const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // undefined = session not restored yet, null = signed out
  const [userId, setUserId] = useState<string | null | undefined>(supabase ? undefined : null);
  const [account, setAccount] = useState<Account | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    // The callback must stay synchronous: awaiting Supabase calls inside it can deadlock.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  const refresh = useCallback(async () => {
    if (!userId) return;
    setFailed(false);
    try { setAccount(await loadAccount(userId)); } catch { setFailed(true); }
  }, [userId]);

  useEffect(() => {
    setAccount(null);
    void refresh();
  }, [refresh]);

  const current = account && account.profile.id === userId ? account : null;
  const status = userId === null ? "anonymous" : current ? "ready" : failed ? "error" : "loading";
  return <AuthContext.Provider value={{ status, account: current, refresh }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider is missing");
  return value;
}
