"use client";

import { useState } from "react";

export function AdminLoginForm({ next }: { next: string }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    const res = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
    if (res.ok) { window.location.assign(next); return; }
    setSending(false);
    setError("Contraseña incorrecta.");
  }
  return (
    <form className="panel form" onSubmit={submit}>
      <div className="field">
        <label htmlFor="pw">Contraseña del panel</label>
        <input id="pw" type="password" autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setError(""); }}
               aria-invalid={error ? true : undefined} aria-describedby={error ? "pw-err" : undefined} required />
        {error && <p id="pw-err" className="error">{error}</p>}
      </div>
      <button className="btn btn-primary btn-block" disabled={sending || !password}>{sending ? "Ingresando…" : "Ingresar"}</button>
    </form>
  );
}
