import { useState, type FormEvent } from "react";
import { useAuth } from "../lib/auth";

export default function Login() {
  const { signIn, signUp, google, reset } = useAuth();
  const [mode, setMode] = useState<"in" | "up" | "reset">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(() => { try { const m = sessionStorage.getItem("texes-hub:idle"); if (m) { sessionStorage.removeItem("texes-hub:idle"); return m; } } catch { /* ignore */ } return null; });
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const r = mode === "in" ? await signIn(email, password) : mode === "up" ? await signUp(email, password) : await reset(email);
    setMsg(r); setBusy(false);
  }
  return (
    <main className="login">
      <form className="card" onSubmit={submit}>
        <h1>TExES study hub</h1>
        <p className="muted">by ESTHER BURNETT</p>
        <label>Email<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        {mode !== "reset" && (
          <>
          <label>Password<input type="password" required minLength={mode === "up" ? 12 : undefined} autoComplete={mode === "in" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          {mode === "up" && <p className="muted small">At least 12 characters, with a lowercase letter, an uppercase letter, a number and a symbol.</p>}
          </>
        )}
        <button className="btn pri" disabled={busy}>{mode === "in" ? "Log in" : mode === "up" ? "Create account" : "Send reset link"}</button>
        {mode !== "reset" && <button type="button" className="btn" onClick={async () => setMsg(await google())}>Continue with Google</button>}
        {msg && <p className="notice" role="status">{msg}</p>}
        <div className="row small">
          {mode !== "in" && <button type="button" className="link" onClick={() => setMode("in")}>Log in</button>}
          {mode !== "up" && <button type="button" className="link" onClick={() => setMode("up")}>Create an account</button>}
          {mode !== "reset" && <button type="button" className="link" onClick={() => setMode("reset")}>Forgot password</button>}
        </div>
        <p className="muted small">Passwords are handled by Supabase Auth. This site never sees or stores them. <a href="/privacy">Privacy policy</a></p>
      </form>
    </main>
  );
}
