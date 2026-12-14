import type { Metadata } from "next";
import { CheckoutForm } from "@/components/CheckoutForm";
import { getPaymentProvider } from "@/lib/payments";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Pagar" };

export default async function CheckoutPage() {
  const user = await currentUser();
  const simulated = getPaymentProvider().name === "simulado";
  return (
    <div className="wrap">
      <h1 className="page-title">Finalizar compra</h1>
      <CheckoutForm
        user={user ? { name: user.name, email: user.email } : null}
        providerLabel={simulated ? "Demo: el pago es simulado y no se cobra nada." : "Pagas en Mercado Pago. Nosotros no vemos ni guardamos los datos de tu tarjeta."}
      />
    </div>
  );
}
