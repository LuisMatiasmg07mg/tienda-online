import { CartProvider } from "@/components/cart";
import { CartDrawer } from "@/components/CartDrawer";
import { Header } from "@/components/Header";
import { listProducts } from "@/lib/catalog";
import { getDb, isDemoDb } from "@/lib/db";
import { getPaymentProvider } from "@/lib/payments";
import { currentUser } from "@/lib/session";
import { STORE } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [products, user] = await Promise.all([listProducts(await getDb()), currentUser()]);
  const catalog = products.map(({ slug, name, price, stock, image }) => ({ slug, name, price, stock, image }));
  const demo = getPaymentProvider().name === "simulado";
  return (
    <CartProvider catalog={catalog}>
      <a href="#contenido" className="skip">Saltar al contenido</a>
      <Header userName={user?.name ?? null} />
      <main id="contenido">{children}</main>
      <footer className="footer">
        <div className="wrap footer-inner">
          <div><strong>{STORE.name}</strong><p>{STORE.address}</p><p>Tostamos los lunes y despachamos de martes a viernes.</p></div>
          <div>
            <p>Tienda de demostración: los productos y el negocio son ficticios.</p>
            <p>{demo ? "Pagos en modo simulado: no se cobra nada." : "Pagos procesados por Mercado Pago."}{isDemoDb() ? " Los datos se reinician con el servidor." : ""}</p>
            <p><a href="/admin" className="link">Panel del negocio</a></p>
          </div>
        </div>
      </footer>
      <CartDrawer />
    </CartProvider>
  );
}
