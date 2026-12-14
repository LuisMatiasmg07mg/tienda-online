import { ProductRow } from "@/components/AdminActions";
import { listProducts } from "@/lib/catalog";
import { getDb } from "@/lib/db";

export const metadata = { title: "Productos" };

export default async function AdminProducts() {
  const products = await listProducts(await getDb(), { includeInactive: true });
  return (
    <>
      <h1 style={{ fontSize: "2rem", marginBottom: 6 }}>Productos y stock</h1>
      <p className="muted" style={{ marginBottom: 20 }}>El stock que ves ya descuenta lo reservado en pedidos pendientes de pago. Los productos ocultos no aparecen en la tienda.</p>
      <section className="panel" style={{ padding: 0 }}>
        <div className="table-wrap"><table>
          <thead><tr><th>Producto</th><th className="num">Precio</th><th className="num">Stock</th><th>Tienda</th><th></th></tr></thead>
          <tbody>{products.map((p) => <ProductRow key={p.slug} product={p} />)}</tbody>
        </table></div>
      </section>
    </>
  );
}
