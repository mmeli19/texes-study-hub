import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";

interface AuthCtx {
  session: Session | null; ready: boolean; userId: string | null;
  signIn(email: string, password: string): Promise<string | null>;
  signUp(email: string, password: string): Promise<string | null>;
  google(): Promise<string | null>;
  reset(email: string): Promise<string | null>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<string | null>;
}
const Ctx = createContext<AuthCtx>(null as unknown as AuthCtx);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  const msg = (e: { message: string } | null) => (e ? e.message : null);
  const value: AuthCtx = {
    session, ready, userId: session?.user.id ?? null,
    async signIn(email, password) { return msg((await supabase!.auth.signInWithPassword({ email, password })).error); },
    async signUp(email, password) {
      const r = await supabase!.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
      if (r.error) return r.error.message;
      return r.data.session ? null : "Check your email and click the confirmation link, then log in.";
    },
    async google() { return msg((await supabase!.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } })).error); },
    async reset(email) { return msg((await supabase!.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })).error) ?? "Reset link sent. Check your email."; },
    async signOut() { await supabase?.auth.signOut(); },
    async deleteAccount() {
      if (!supabase || !session) return "You are not signed in.";
      const uid = session.user.id;
      const { error } = await supabase.rpc("delete_my_account");
      if (error) return error.message;
      try { localStorage.removeItem(`texes-hub:${uid}`); } catch { /* ignore */ }
      await supabase.auth.signOut();
      return null;
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
