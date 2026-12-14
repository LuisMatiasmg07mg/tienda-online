"use client";

export function LogoutCustomer() {
  return (
    <button type="button" className="btn btn-secondary btn-small" onClick={async () => { await fetch("/api/cuenta/salir", { method: "POST" }); window.location.assign("/"); }}>
      Cerrar sesión
    </button>
  );
}
