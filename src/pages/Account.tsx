import { useState } from "react";
import { useAuth } from "../lib/auth";
import { cloudEnabled } from "../lib/supabase";

export default function Account() {
  const { session, signOut, deleteAccount } = useAuth();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!cloudEnabled || !session) return <div className="card"><h2>Account</h2><p className="muted">No account is signed in.</p></div>;

  const providers = (session.user.identities ?? []).map((i) => (i.provider === "email" ? "email and password" : i.provider === "google" ? "Google" : i.provider));
  async function remove() {
    setBusy(true); setMsg(null);
    const r = await deleteAccount();
    setBusy(false);
    if (r) setMsg("Could not delete your account: " + r);
  }
  return (
    <div className="stack">
      <h1>Account</h1>
      <div className="card">
        <p><b>Email:</b> {session.user.email}</p>
        <p><b>Signed up with:</b> {providers.join(", ") || "unknown"}</p>
        <div className="row"><button className="btn" onClick={signOut}>Log out</button></div>
      </div>
      <div className="card" style={{ borderColor: "var(--bad, #c0392b)" }}>
        <h3>Delete my account</h3>
        <p>This permanently deletes your login and all your saved progress (flashcards, quizzes, exams, weak spots) from the server. It cannot be undone. This works the same whether you signed up with email or Google.</p>
        <label>Type DELETE to confirm
          <input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" /></label>
        <div className="row"><button className="btn bad" disabled={busy || text !== "DELETE"} onClick={remove}>{busy ? "Deleting..." : "Delete my account forever"}</button></div>
        {msg && <p role="alert" style={{ color: "var(--bad, #c0392b)" }}>{msg}</p>}
      </div>
    </div>
  );
}
