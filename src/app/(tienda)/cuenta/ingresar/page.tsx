import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { safeNext } from "@/lib/safe-next";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Ingresar" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next, "/cuenta");
  if (await currentUser()) redirect(next);
  return (
    <div className="auth">
      <h1 className="page-title" style={{ paddingTop: 0 }}>Ingresa a tu cuenta</h1>
      <p className="muted" style={{ marginTop: -12, marginBottom: 20 }}>Con una cuenta ves todos tus pedidos en un solo lugar. Para comprar no es obligatoria.</p>
      <AuthForm mode="ingresar" next={next} />
    </div>
  );
}
