import type { Metadata } from "next";
import { AdminLoginForm } from "@/components/AdminLoginForm";
import { DEMO_PASSWORD } from "@/lib/admin-auth";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Panel del negocio", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next, "/admin");
  const demo = !process.env.ADMIN_PASSWORD?.trim();
  return (
    <main className="auth">
      <h1 className="page-title" style={{ paddingTop: 0 }}>Panel del negocio</h1>
      <p className="muted" style={{ marginTop: -12, marginBottom: 20 }}>Pedidos, estados de despacho y stock de la tienda.</p>
      {demo && <p className="alert alert-info" style={{ marginBottom: 16 }}>Es una demo: la contraseña es <strong>{DEMO_PASSWORD}</strong></p>}
      <AdminLoginForm next={next} />
    </main>
  );
}
