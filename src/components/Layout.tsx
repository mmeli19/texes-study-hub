import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { cloudEnabled } from "../lib/supabase";
import { useStore } from "../lib/store";
import { SUBJECT_IDS, SUBJECTS } from "../lib/subjects";
import RefPanel from "./RefPanel";

export default function Layout({ children }: { children: ReactNode }) {
  const { session, signOut } = useAuth();
  const { syncing, error } = useStore();
  return (
    <>
      <header className="top">
        <b className="brand"><img src="/favicon.svg" alt="" width="22" height="22" style={{ verticalAlign: "-5px", marginRight: 8 }} />TExES study hub</b>
        <nav className="subnav" aria-label="Subject">
          <NavLink to="/" end className="st">Progress</NavLink>
          <NavLink to="/roadmap" className="st">Roadmap</NavLink>
          {SUBJECT_IDS.map((s) => <NavLink key={s} to={`/${s}`} className="st">{SUBJECTS[s].short}</NavLink>)}
        </nav>
        <div className="who">
          {cloudEnabled ? (
            <>
              <span className="muted small">{syncing ? "Saving..." : error ? "Not saved" : "Saved"} · {session?.user.email}</span>
              <NavLink to="/account" className="btn sm">Account</NavLink>
              <button className="btn sm" onClick={signOut}>Log out</button>
            </>
          ) : <span className="muted small">Local mode (no account configured)</span>}
        </div>
      </header>
      {error && <div className="alert">{error}</div>}
      <main className="wrap">{children}</main>
      <RefPanel />
    </>
  );
}
