"use client";

import Link from "next/link";
import { useState } from "react";

export function AuthForm({ mode, next }: { mode: "ingresar" | "registro"; next: string }) {
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const register = mode === "registro";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    setSending(true);
    setMessage("");
    const res = await fetch(`/api/cuenta/${mode}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
    const data = await res.json().catch(() => ({}));
    if (res.ok) { window.location.assign(next); return; }
    setSending(false);
    setErrors(data.fields ?? {});
    setMessage(data.error ?? "Algo salió mal. Intenta de nuevo.");
  }

  const err = (k: string) => errors[k]?.[0];
  const input = (k: string) => ({ id: k, name: k, "aria-invalid": err(k) ? true : undefined, "aria-describedby": err(k) ? `${k}-err` : undefined });

  return (
    <form className="panel form" onSubmit={submit} noValidate>
      {register && (
        <div className="field"><label htmlFor="name">Nombre</label><input {...input("name")} autoComplete="name" required />{err("name") && <p id="name-err" className="error">{err("name")}</p>}</div>
      )}
      <div className="field"><label htmlFor="email">Email</label><input {...input("email")} type="email" autoComplete="email" required />{err("email") && <p id="email-err" className="error">{err("email")}</p>}</div>
      <div className="field">
        <label htmlFor="password">Contraseña</label>
        <input {...input("password")} type="password" autoComplete={register ? "new-password" : "current-password"} required minLength={register ? 8 : undefined} />
        {register && !err("password") && <p className="hint">Al menos 8 caracteres.</p>}
        {err("password") && <p id="password-err" className="error">{err("password")}</p>}
      </div>
      {message && !Object.keys(errors).length && <p className="alert alert-error" role="alert">{message}</p>}
      <button className="btn btn-primary btn-block" disabled={sending}>{sending ? "Un momento…" : register ? "Crear cuenta" : "Ingresar"}</button>
      <p className="muted small" style={{ textAlign: "center" }}>
        {register ? <>¿Ya tienes cuenta? <Link className="link" href={`/cuenta/ingresar?next=${encodeURIComponent(next)}`}>Ingresa</Link></>
          : <>¿Primera vez? <Link className="link" href={`/cuenta/registro?next=${encodeURIComponent(next)}`}>Crea una cuenta</Link></>}
      </p>
    </form>
  );
}
