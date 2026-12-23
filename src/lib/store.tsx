import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "./auth";
import { supabase } from "./supabase";
import type { SrsData, SubjectId } from "./types";
import { migrateSrs } from "./logic";
import { SUBJECTS } from "./subjects";

export type Key = "srs" | "tests" | "seen" | "weak" | "quizzes";
interface Entry { data: unknown; ts: number }
type Mem = Record<string, Entry>;
interface StoreCtx {
  get<T>(s: SubjectId, k: Key, fallback: T): T;
  set<T>(s: SubjectId, k: Key, v: T): void;
  syncing: boolean; error: string | null;
}
const Ctx = createContext<StoreCtx>(null as unknown as StoreCtx);
export const useStore = () => useContext(Ctx);

const id = (s: SubjectId, k: Key) => `${s}:${k}`;
const lsKey = (u: string) => `texes-hub:${u}`;
function readLocal(u: string): Mem { try { return JSON.parse(localStorage.getItem(lsKey(u)) || "{}"); } catch { return {}; } }
function writeLocal(u: string, m: Mem) { try { localStorage.setItem(lsKey(u), JSON.stringify(m)); } catch { /* storage full or blocked */ } }

export function StoreProvider({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  const who = userId ?? "guest";
  const [mem, setMem] = useState<Mem>(() => readLocal(who));
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = useRef<Set<string>>(new Set());
  const timer = useRef<number | null>(null);
  const memRef = useRef(mem); memRef.current = mem;

  const flush = useCallback(async () => {
    if (!supabase || !userId || !dirty.current.size) return;
    const keys = [...dirty.current]; dirty.current.clear();
    const rows = keys.map((k) => {
      const [subject, key] = k.split(":");
      const e = memRef.current[k];
      if (!e) return null;
      return { user_id: userId, subject, key, data: e.data, updated_at: new Date(e.ts).toISOString() };
    }).filter((r): r is NonNullable<typeof r> => r !== null);
    setSyncing(true);
    const { error: err } = await supabase.from("progress").upsert(rows);
    setSyncing(false);
    if (err) { keys.forEach((k) => dirty.current.add(k)); setError("Could not save to your account: " + err.message); }
    else setError(null);
  }, [userId]);

  // on login (or user change): load local cache, then merge with cloud (newest wins)
  useEffect(() => {
    const local = readLocal(who);
    setMem(local);
    if (!supabase || !userId) return;
    let cancelled = false;
    (async () => {
      setSyncing(true);
      const { data, error: err } = await supabase.from("progress").select("subject,key,data,updated_at");
      if (cancelled) return;
      setSyncing(false);
      if (err) { setError("Could not load your saved progress: " + err.message); return; }
      const merged: Mem = { ...local };
      const seen = new Set<string>();
      for (const r of data ?? []) {
        const k = `${r.subject}:${r.key}`; seen.add(k);
        const ts = new Date(r.updated_at).getTime();
        if (!merged[k] || merged[k].ts < ts) merged[k] = { data: r.data, ts };
        else if (merged[k].ts > ts) dirty.current.add(k);
      }
      Object.keys(merged).forEach((k) => { if (!seen.has(k)) dirty.current.add(k); });
      memRef.current = merged; setMem(merged); writeLocal(who, merged); flush();
    })();
    return () => { cancelled = true; };
  }, [who, userId, flush]);

  useEffect(() => {
    const onHide = () => { flush(); };
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });
    return () => window.removeEventListener("pagehide", onHide);
  }, [flush]);

  const get = useCallback(<T,>(s: SubjectId, k: Key, fallback: T): T => {
    const e = mem[id(s, k)]; if (!e) return fallback;
    if (k === "srs") return migrateSrs(e.data as SrsData, SUBJECTS[s].removed) as unknown as T;
    return e.data as T;
  }, [mem]);

  const set = useCallback(<T,>(s: SubjectId, k: Key, v: T) => {
    const key = id(s, k);
    setMem((m) => { const n = { ...m, [key]: { data: v, ts: Date.now() } }; memRef.current = n; writeLocal(who, n); return n; });
    dirty.current.add(key);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 1500);
  }, [who, flush]);

  return <Ctx.Provider value={{ get, set, syncing, error }}>{children}</Ctx.Provider>;
}
